import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { EventRevenueFilterInterface } from '../interfaces/event-revenue-filter.interface';
import type { EventRevenueRowInterface } from '../interfaces/event-revenue-row.interface';

@Injectable()
export class EventRevenueRepository {
  constructor(private readonly database: DataSource) {}

  async canReadEvent(eventId: string, merchantId: string | null): Promise<boolean> {
    const [result]: { allowed: boolean }[] = await this.database.query(`
      SELECT EXISTS (
        SELECT 1 FROM events WHERE id = $1 AND ($2::uuid IS NULL OR merchant_id = $2)
        UNION ALL
        SELECT 1 FROM event_ticket_payments WHERE event_id = $1 AND merchant_id = $2
      ) AS allowed
    `, [eventId, merchantId]);
    return result.allowed;
  }

  report({ from, to, merchantId, eventId, city, category }: EventRevenueFilterInterface): Promise<EventRevenueRowInterface[]> {
    return this.database.query(`
      WITH scoped_payments AS (
        SELECT payment.*, event.name AS event_name, merchant.display_name AS organizer_name,
          fee.currency AS fee_currency, fee.per_ticket_minor
        FROM event_ticket_payments AS payment
        JOIN events AS event ON event.id = payment.event_id
        JOIN merchants AS merchant ON merchant.id = payment.merchant_id
        LEFT JOIN event_ticket_fee_rules AS fee ON fee.id = payment.fee_rule_id
        WHERE ($3::uuid IS NULL OR payment.merchant_id = $3)
          AND ($4::uuid IS NULL OR payment.event_id = $4)
          AND ($5::text IS NULL OR lower(btrim(event.city)) = $5)
          AND ($6::text IS NULL OR lower(btrim(event.category)) = $6)
          AND payment.paid_at < ($2::date::timestamp AT TIME ZONE 'UTC')
      ), entries AS (
        SELECT payment.event_id, payment.event_name, payment.merchant_id, payment.organizer_name,
          movement.currency, movement.paid_tickets, movement.refunded_tickets,
          movement.gross_minor, movement.refunded_minor, movement.fee_accrued_minor, movement.fee_reversed_minor,
          0 AS resold_tickets, 0::numeric AS resale_fee_minor
        FROM scoped_payments AS payment
        CROSS JOIN LATERAL (
          SELECT payment.currency, payment.ticket_count AS paid_tickets, 0 AS refunded_tickets,
            payment.amount_minor AS gross_minor, 0 AS refunded_minor,
            0::numeric AS fee_accrued_minor, 0::numeric AS fee_reversed_minor
          WHERE payment.paid_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
          UNION ALL
          SELECT payment.currency, 0, refund.refunded_tickets, 0, refund.amount_minor, 0, 0
          FROM event_ticket_refunds AS refund WHERE refund.payment_id = payment.id
            AND refund.refunded_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
            AND refund.refunded_at < ($2::date::timestamp AT TIME ZONE 'UTC')
          UNION ALL
          SELECT payment.fee_currency, 0, 0, 0, 0, payment.per_ticket_minor::numeric * payment.ticket_count, 0
          WHERE payment.paid_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND payment.per_ticket_minor > 0
          UNION ALL
          SELECT payment.fee_currency, 0, 0, 0, 0, 0, payment.per_ticket_minor::numeric * refund.refunded_tickets
          FROM event_ticket_refunds AS refund WHERE refund.payment_id = payment.id
            AND refund.refunded_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
            AND refund.refunded_at < ($2::date::timestamp AT TIME ZONE 'UTC')
            AND payment.per_ticket_minor > 0 AND refund.refunded_tickets > 0
        ) AS movement
        UNION ALL
        SELECT listing.event_id, event.name, merchant.id, merchant.display_name, listing.currency,
          0, 0, 0, 0, 0, 0, 1, listing.fee_minor
        FROM ticket_resale_listings AS listing
        JOIN events AS event ON event.id = listing.event_id
        LEFT JOIN merchants AS merchant ON merchant.id = event.merchant_id
        JOIN checkout_payments AS checkout ON checkout.id = listing.payment_id
          AND checkout.resale_listing_id = listing.id AND checkout.state = 'paid'
        WHERE $3::uuid IS NULL AND listing.status = 'sold'
          AND listing.sold_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
          AND listing.sold_at < ($2::date::timestamp AT TIME ZONE 'UTC')
          AND ($4::uuid IS NULL OR listing.event_id = $4)
          AND ($5::text IS NULL OR lower(btrim(event.city)) = $5)
          AND ($6::text IS NULL OR lower(btrim(event.category)) = $6)
      )
      SELECT CASE WHEN grouping(event_id) = 0 THEN 'event'
        WHEN grouping(merchant_id) = 0 THEN 'organizer' ELSE 'total' END AS dimension,
        merchant_id AS "merchantId", organizer_name AS "organizerName",
        event_id AS "eventId", event_name AS "eventName", currency,
        sum(paid_tickets)::float8 AS "paidTickets",
        sum(refunded_tickets)::float8 AS "refundedTickets",
        (sum(paid_tickets) - sum(refunded_tickets))::float8 AS "netPaidTickets",
        sum(gross_minor)::text AS "grossTicketRevenueMinor",
        sum(refunded_minor)::text AS "refundedTicketRevenueMinor",
        (sum(gross_minor) - sum(refunded_minor))::text AS "netTicketRevenueMinor",
        sum(fee_accrued_minor)::text AS "officeFeesAccruedMinor",
        sum(fee_reversed_minor)::text AS "officeFeesReversedMinor",
        (sum(fee_accrued_minor) - sum(fee_reversed_minor))::text AS "netOfficeFeeRevenueMinor",
        sum(resold_tickets)::float8 AS "resoldTickets",
        sum(resale_fee_minor)::text AS "resaleFeeRevenueMinor",
        (sum(fee_accrued_minor) - sum(fee_reversed_minor) + sum(resale_fee_minor))::text AS "totalPlatformFeeRevenueMinor"
      FROM entries
      GROUP BY GROUPING SETS ((currency), (merchant_id, organizer_name, currency),
        (event_id, event_name, merchant_id, organizer_name, currency))
      ORDER BY dimension, event_name, organizer_name, event_id, merchant_id, currency
    `, [from, to, merchantId, eventId, city, category]);
  }
}
