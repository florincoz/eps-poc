import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { CheckoutPaymentInterface } from '../interfaces/checkout-payment.interface';

export const checkoutPaymentColumns = `id, event_id AS "eventId", customer_id AS "customerId", hold_id AS "holdId", resale_listing_id AS "resaleListingId",
  inventory_id AS "inventoryId", items, currency, amount_minor::text AS "amountMinor", state,
  attempt_id AS "attemptId", message`;

@Injectable()
export class CheckoutPaymentRepository {
  constructor(private readonly database: DataSource) {}

  async start(
    eventId: string, customerId: string, holdId: string, requestId: string,
    loadHold: (manager: EntityManager) => Promise<Pick<CheckoutPaymentInterface, 'inventoryId' | 'items' | 'currency'> & { totalMinor: number }>,
  ): Promise<CheckoutPaymentInterface> {
    return this.database.transaction(async (manager) => {
      await this.lockCustomerCheckout(eventId, customerId, manager);
      const [existing]: CheckoutPaymentInterface[] = await manager.query(`
        SELECT ${checkoutPaymentColumns} FROM checkout_payments WHERE event_id = $1 AND customer_id = $2 AND hold_id = $3
          AND resale_listing_id IS NULL AND (request_id = $4 OR state NOT IN ('failed', 'refunded'))
        ORDER BY (request_id = $4) DESC LIMIT 1
      `, [eventId, customerId, holdId, requestId]);
      if (existing) return existing;

      await this.enforceAttemptLimit(eventId, customerId, manager);

      const hold = await loadHold(manager);
      const [created]: CheckoutPaymentInterface[] = await manager.query(`
        INSERT INTO checkout_payments (event_id, customer_id, hold_id, request_id, inventory_id, items, currency, amount_minor)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${checkoutPaymentColumns}
      `, [eventId, customerId, holdId, requestId, hold.inventoryId, JSON.stringify(hold.items), hold.currency, hold.totalMinor]);
      return created;
    });
  }

  async lockCustomerCheckout(eventId: string, customerId: string, manager: EntityManager): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 20083))', [`${eventId}:${customerId}`]);
  }

  async enforceAttemptLimit(eventId: string, customerId: string, manager: EntityManager): Promise<void> {
    const [recent]: { attempts: number }[] = await manager.query(`
      SELECT count(*)::integer AS attempts FROM checkout_payments WHERE event_id = $1 AND customer_id = $2
        AND created_at >= clock_timestamp() - INTERVAL '1 minute'
    `, [eventId, customerId]);
    if (recent.attempts >= 6) throw new HttpException('Too many payment attempts', HttpStatus.TOO_MANY_REQUESTS);
  }

  async findLatest(eventId: string, customerId: string, holdId: string): Promise<CheckoutPaymentInterface | null> {
    const [job]: CheckoutPaymentInterface[] = await this.database.query(`
      SELECT ${checkoutPaymentColumns} FROM checkout_payments WHERE event_id = $1 AND customer_id = $2 AND hold_id = $3 AND resale_listing_id IS NULL
      ORDER BY created_at DESC, id DESC LIMIT 1
    `, [eventId, customerId, holdId]);
    return job ?? null;
  }

  async ticketIds(job: CheckoutPaymentInterface): Promise<string[]> {
    if (job.state !== 'paid') return [];
    const tickets: { id: string }[] = await this.database.query(job.resaleListingId
      ? 'SELECT ticket_id AS id FROM ticket_resale_listings WHERE id = $1'
      : 'SELECT id FROM issued_event_tickets WHERE checkout_id = $1 ORDER BY tier_id, ordinal',
    [job.resaleListingId ?? job.id]);
    return tickets.map(({ id }) => id);
  }

  async processNext(work: (job: CheckoutPaymentInterface, manager: EntityManager) => Promise<void>): Promise<boolean> {
    let selectedId: string | undefined;
    try {
      return await this.database.transaction(async (manager) => {
        const [job]: CheckoutPaymentInterface[] = await manager.query(`
          SELECT ${checkoutPaymentColumns} FROM checkout_payments WHERE due_at <= clock_timestamp()
          ORDER BY due_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
        `);
        if (!job) return false;
        selectedId = job.id;
        await work(job, manager);
        return true;
      });
    } catch (error) {
      if (selectedId) {
        await this.database.query(`
          UPDATE checkout_payments SET due_at = clock_timestamp() + INTERVAL '2 seconds'
          WHERE id = $1 AND due_at <= clock_timestamp()
        `, [selectedId]);
      }
      throw error;
    }
  }

  async transition(
    jobId: string, state: CheckoutPaymentInterface['state'], manager: EntityManager,
    options: { attemptId?: string | null; delayMs?: number; message?: string } = {},
  ): Promise<void> {
    const terminal = state === 'paid' || state === 'failed' || state === 'refunded';
    await manager.query(`
      UPDATE checkout_payments SET state = $2, attempt_id = $3, message = $4,
        due_at = CASE WHEN $5::boolean THEN NULL ELSE clock_timestamp() + $6::integer * INTERVAL '1 millisecond' END
      WHERE id = $1
    `, [jobId, state, options.attemptId ?? null, options.message ?? null, terminal, options.delayMs ?? 0]);
  }

  async lockIssuableTiers(job: CheckoutPaymentInterface, manager: EntityManager): Promise<boolean> {
    const [event]: { frozenAt: Date | null }[] = await manager.query(`
      SELECT gates_frozen_at AS "frozenAt" FROM events WHERE id = $1 FOR UPDATE
    `, [job.eventId]);
    if (!event || event.frozenAt) return false;
    const tiers: { id: string; remaining: number }[] = await manager.query(`
      SELECT id, capacity - issued_quantity AS remaining FROM event_ticket_tiers
      WHERE event_id = $1 AND id = ANY($2::uuid[]) ORDER BY id FOR UPDATE
    `, [job.eventId, job.items.map(({ tierId }) => tierId)]);
    return job.items.every((item) => (tiers.find(({ id }) => id === item.tierId)?.remaining ?? 0) >= item.quantity);
  }

  async issueTickets(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const [{ revision }]: { revision: number }[] = await manager.query(`
      WITH updated AS (UPDATE events SET gate_revision = gate_revision + 1 WHERE id = $1 RETURNING gate_revision)
      SELECT gate_revision AS revision FROM updated
    `, [job.eventId]);
    for (const { tierId, quantity } of job.items) {
      await manager.query(`UPDATE event_ticket_tiers SET issued_quantity = issued_quantity + $2 WHERE id = $1`, [tierId, quantity]);
      await manager.query(`
        INSERT INTO issued_event_tickets (checkout_id, tier_id, ordinal, owner_id, credential_revision)
        SELECT $1, $2, ordinal, $4, $5 FROM generate_series(1, $3::integer) AS ordinal
      `, [job.id, tierId, quantity, job.customerId, revision]);
    }
  }
}
