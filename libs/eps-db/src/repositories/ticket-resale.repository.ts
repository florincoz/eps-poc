import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { CheckoutPaymentInterface } from '../interfaces/checkout-payment.interface';
import type { OwnedTicketInterface } from '../interfaces/owned-ticket.interface';
import { checkoutPaymentColumns, CheckoutPaymentRepository } from './checkout-payment.repository';
import { ResaleFeeSettingsRepository } from './resale-fee-settings.repository';

const resaleOpen = `event.gates_frozen_at IS NULL AND event.deleted_at IS NULL AND event.status = 'published'
  AND event.starts_at > clock_timestamp()`;

@Injectable()
export class TicketResaleRepository {
  constructor(
    private readonly database: DataSource,
    private readonly checkouts: CheckoutPaymentRepository,
    private readonly resaleFees: ResaleFeeSettingsRepository,
  ) {}

  wallet(customerId: string): Promise<OwnedTicketInterface[]> {
    return this.database.query(`
      SELECT ticket.id, event.id AS "eventId", event.name AS "eventName", tier.name AS "tierName",
        tier.price_minor AS "faceValueMinor", tier.currency, ticket.credential_version AS version,
        COALESCE(event.ends_at, event.starts_at + INTERVAL '12 hours') AS "expiresAt",
        (${resaleOpen} AND scan.id IS NULL) AS "canResell", listing.id AS "listingId",
        listing.status AS "listingStatus", (scan.id IS NOT NULL) AS redeemed,
        settings.rate_basis_points AS "resaleFeeBasisPoints"
      FROM issued_event_tickets AS ticket JOIN event_ticket_tiers AS tier ON tier.id = ticket.tier_id
      JOIN events AS event ON event.id = tier.event_id
      LEFT JOIN ticket_resale_listings AS listing ON listing.ticket_id = ticket.id AND listing.status IN ('available', 'pending')
      LEFT JOIN event_gate_scans AS scan ON scan.ticket_id = ticket.id
      JOIN ticket_resale_fee_settings AS settings ON settings.singleton
      WHERE ticket.owner_id = $1 ORDER BY event.starts_at, ticket.id
    `, [customerId]);
  }

  list(eventId?: string, after?: string, customerId?: string, listingId?: string) {
    return this.database.query(`
      SELECT listing.id, listing.event_id AS "eventId", event.name AS "eventName", tier.name AS "tierName", event.starts_at AS "startsAt",
        listing.price_minor::double precision AS "priceMinor", listing.face_value_minor::integer AS "faceValueMinor",
        listing.currency, COALESCE(listing.seller_id = $3::uuid, FALSE) AS "isOwnListing"
      FROM ticket_resale_listings AS listing JOIN events AS event ON event.id = listing.event_id
      JOIN issued_event_tickets AS ticket ON ticket.id = listing.ticket_id JOIN event_ticket_tiers AS tier ON tier.id = ticket.tier_id
      WHERE listing.status = 'available' AND ${resaleOpen}
        AND ($1::uuid IS NULL OR listing.event_id = $1)
        AND ($4::uuid IS NULL OR listing.id = $4)
        AND ($2::uuid IS NULL OR (event.starts_at, listing.price_minor, listing.id) > (
          SELECT previous_event.starts_at, previous.price_minor, previous.id
          FROM ticket_resale_listings AS previous JOIN events AS previous_event ON previous_event.id = previous.event_id
          WHERE previous.id = $2
        ))
      ORDER BY event.starts_at, listing.price_minor, listing.id LIMIT 100
    `, [eventId ?? null, after ?? null, customerId ?? null, listingId ?? null]);
  }

  offer(ticketId: string, sellerId: string, priceMinor: number, expectedFeeBasisPoints?: number) {
    return this.database.transaction(async (manager) => {
      const [known]: { eventId: string }[] = await manager.query(`
        SELECT tier.event_id AS "eventId" FROM issued_event_tickets AS ticket JOIN event_ticket_tiers AS tier ON tier.id = ticket.tier_id
        WHERE ticket.id = $1 AND ticket.owner_id = $2
      `, [ticketId, sellerId]);
      if (!known) throw new NotFoundException('Ticket not found');
      if (!(await this.lockEvent(known.eventId, manager))?.open) throw new ConflictException('Resale has closed for this event');
      const [ticket]: { priceMinor: number; currency: string; listed: boolean }[] = await manager.query(`
        SELECT tier.price_minor AS "priceMinor", tier.currency,
          EXISTS (SELECT 1 FROM ticket_resale_listings WHERE ticket_id = ticket.id AND status IN ('available', 'pending')) AS listed
        FROM issued_event_tickets AS ticket JOIN event_ticket_tiers AS tier ON tier.id = ticket.tier_id
        WHERE ticket.id = $1 AND ticket.owner_id = $2 AND NOT EXISTS (SELECT 1 FROM event_gate_scans WHERE ticket_id = ticket.id)
        FOR UPDATE OF ticket
      `, [ticketId, sellerId]);
      if (!ticket) throw new NotFoundException('Ticket not found');
      if (ticket.listed) throw new ConflictException('This ticket is already listed');
      const maximum = Math.floor(ticket.priceMinor * 110 / 100);
      if (priceMinor > maximum) throw new BadRequestException(`The maximum resale price is ${maximum} minor units`);
      const { rateBasisPoints } = await this.resaleFees.get(manager);
      if (expectedFeeBasisPoints !== undefined && expectedFeeBasisPoints !== rateBasisPoints) {
        throw new ConflictException('The resale fee has changed. Review the updated fee and try again.');
      }
      const feeMinor = Math.floor(priceMinor * rateBasisPoints / 10_000);
      const [{ id }]: { id: string }[] = await manager.query(`
        INSERT INTO ticket_resale_listings (event_id, ticket_id, seller_id, face_value_minor, price_minor, fee_minor, currency)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
      `, [known.eventId, ticketId, sellerId, ticket.priceMinor, priceMinor, feeMinor, ticket.currency]);
      return { id, priceMinor, feeMinor, proceedsMinor: priceMinor - feeMinor, feeBasisPoints: rateBasisPoints };
    });
  }

  async cancel(listingId: string, sellerId: string): Promise<void> {
    const [closed]: { id: string }[] = await this.database.query(`
      WITH canceled AS (UPDATE ticket_resale_listings SET status = 'canceled'
        WHERE id = $1 AND seller_id = $2 AND status = 'available' RETURNING id) SELECT id FROM canceled
    `, [listingId, sellerId]);
    if (!closed) throw new ConflictException('This listing cannot be canceled now');
  }

  async reserve(listingId: string, buyerId: string, requestId: string): Promise<CheckoutPaymentInterface> {
    return this.database.transaction(async (manager) => {
      const [known]: { eventId: string }[] = await manager.query('SELECT event_id AS "eventId" FROM ticket_resale_listings WHERE id = $1', [listingId]);
      if (!known) throw new NotFoundException('Listing not found');
      await this.checkouts.lockCustomerCheckout(known.eventId, buyerId, manager);
      const [existing]: CheckoutPaymentInterface[] = await manager.query(`
        SELECT ${checkoutPaymentColumns} FROM checkout_payments WHERE resale_listing_id = $1 AND customer_id = $2
          AND (request_id = $3 OR state NOT IN ('failed', 'refunded')) ORDER BY (request_id = $3) DESC LIMIT 1
      `, [listingId, buyerId, requestId]);
      if (existing) return existing;
      await this.checkouts.enforceAttemptLimit(known.eventId, buyerId, manager);
      const event = await this.lockEvent(known.eventId, manager);
      if (!event?.open || !event.inventoryId) throw new ConflictException('Resale has closed for this event');
      const [listing]: { sellerId: string; status: string; currency: string; priceMinor: string }[] = await manager.query(`
        SELECT seller_id AS "sellerId", status, currency, price_minor::text AS "priceMinor" FROM ticket_resale_listings WHERE id = $1 FOR UPDATE
      `, [listingId]);
      if (listing?.status !== 'available') throw new ConflictException('This ticket is already being purchased or has sold');
      if (listing.sellerId === buyerId) throw new ConflictException('You own this ticket');
      const [job]: CheckoutPaymentInterface[] = await manager.query(`
        INSERT INTO checkout_payments (event_id, customer_id, hold_id, request_id, inventory_id, items, currency, amount_minor, resale_listing_id)
        VALUES ($1, $2, gen_random_uuid(), $4, $5, '[]', $6, $7, $3) RETURNING ${checkoutPaymentColumns}
      `, [known.eventId, buyerId, listingId, requestId, event.inventoryId, listing.currency, listing.priceMinor]);
      await manager.query(`UPDATE ticket_resale_listings SET status = 'pending', payment_id = $2, buyer_id = $3 WHERE id = $1`,
        [listingId, job.id, buyerId]);
      return job;
    });
  }

  async payment(listingId: string, buyerId: string): Promise<CheckoutPaymentInterface | null> {
    const [job]: CheckoutPaymentInterface[] = await this.database.query(`
      SELECT ${checkoutPaymentColumns} FROM checkout_payments WHERE resale_listing_id = $1 AND customer_id = $2
      ORDER BY created_at DESC, id DESC LIMIT 1
    `, [listingId, buyerId]);
    return job ?? null;
  }

  async transfer(job: CheckoutPaymentInterface, manager: EntityManager): Promise<boolean> {
    if (!(await this.lockEvent(job.eventId, manager))?.open) return false;
    const [listing]: { ticketId: string }[] = await manager.query(`
      SELECT listing.ticket_id AS "ticketId" FROM ticket_resale_listings AS listing
      JOIN issued_event_tickets AS ticket ON ticket.id = listing.ticket_id AND ticket.owner_id = listing.seller_id
      WHERE listing.id = $1 AND listing.payment_id = $2 AND listing.buyer_id = $3 AND listing.status = 'pending'
        AND NOT EXISTS (SELECT 1 FROM event_gate_scans WHERE ticket_id = ticket.id)
      FOR UPDATE OF listing, ticket
    `, [job.resaleListingId, job.id, job.customerId]);
    if (!listing) return false;
    await manager.query(`
      WITH revision AS (UPDATE events SET gate_revision = gate_revision + 1 WHERE id = $1 RETURNING gate_revision)
      UPDATE issued_event_tickets SET owner_id = $2, credential_version = credential_version + 1,
        credential_revision = revision.gate_revision FROM revision WHERE id = $3
    `, [job.eventId, job.customerId, listing.ticketId]);
    await manager.query(`UPDATE ticket_resale_listings SET status = 'sold', sold_at = clock_timestamp() WHERE id = $1`, [job.resaleListingId]);
    return true;
  }

  async releasePayment(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const event = await this.lockEvent(job.eventId, manager);
    await manager.query(`UPDATE ticket_resale_listings SET status = $3, payment_id = NULL, buyer_id = NULL
      WHERE id = $1 AND payment_id = $2 AND status = 'pending'`, [job.resaleListingId, job.id, event?.open ? 'available' : 'canceled']);
  }

  private async lockEvent(eventId: string, manager: EntityManager) {
    const [event]: { open: boolean; inventoryId: string | null }[] = await manager.query(`
      SELECT (${resaleOpen}) AS open, ticket_inventory_id AS "inventoryId" FROM events AS event WHERE id = $1 FOR UPDATE
    `, [eventId]);
    return event;
  }
}
