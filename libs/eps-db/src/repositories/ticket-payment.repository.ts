import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { TicketPaymentError } from '../errors/ticket-payment.error';
import type { TicketPaymentInputInterface } from '../interfaces/ticket-payment-input.interface';
import type { TicketPaymentInterface } from '../interfaces/ticket-payment.interface';
import type { TicketRefundInputInterface } from '../interfaces/ticket-refund-input.interface';
import type { TicketRefundInterface } from '../interfaces/ticket-refund.interface';
import { lockOrganizerRevenue } from './organizer-revenue-lock.utils';

const paymentColumns = `
  id, event_id AS "eventId", merchant_id AS "merchantId", source, external_payment_id AS "externalPaymentId",
  currency, ticket_count AS "ticketCount", amount_minor::text AS "amountMinor", paid_at AS "paidAt"
`;
const refundColumns = `
  id, payment_id AS "paymentId", external_refund_id AS "externalRefundId", refunded_tickets AS "refundedTickets",
  amount_minor::text AS "amountMinor", refunded_at AS "refundedAt"
`;

@Injectable()
export class TicketPaymentRepository {
  constructor(private readonly database: DataSource) {}

  recordPayment(input: TicketPaymentInputInterface, transaction?: EntityManager): Promise<TicketPaymentInterface | null> {
    const record = async (manager: EntityManager) => {
      const { eventId, source, externalPaymentId, currency, ticketCount, amountMinor, paidAt } = input;
      const [event]: { merchantId: string }[] = await manager.query(`
        SELECT merchant_id AS "merchantId" FROM events
        WHERE id = $1 AND merchant_id IS NOT NULL AND (deleted_at IS NULL OR $2 < deleted_at)
        FOR SHARE
      `, [eventId, paidAt]);
      if (event) {
        await lockOrganizerRevenue(manager, event.merchantId);
        const [payment]: TicketPaymentInterface[] = await manager.query(`
          INSERT INTO event_ticket_payments (event_id, merchant_id, source, external_payment_id, currency,
            ticket_count, amount_minor, paid_at, fee_rule_id)
          SELECT $1, $2, $3, $4, $5, $6, $7, $8,
            coalesce(
              CASE WHEN event_rule.per_ticket_minor IS NOT NULL THEN event_rule.id END,
              CASE WHEN organizer_rule.per_ticket_minor IS NOT NULL THEN organizer_rule.id END
            )
          FROM (SELECT 1) AS receipt
          LEFT JOIN LATERAL (
            SELECT id, per_ticket_minor FROM event_ticket_fee_rules
            WHERE merchant_id = $2 AND event_id = $1 AND effective_at <= $8
            ORDER BY effective_at DESC, id DESC LIMIT 1
          ) AS event_rule ON true
          LEFT JOIN LATERAL (
            SELECT id, per_ticket_minor FROM event_ticket_fee_rules
            WHERE merchant_id = $2 AND event_id IS NULL AND effective_at <= $8
            ORDER BY effective_at DESC, id DESC LIMIT 1
          ) AS organizer_rule ON true
          ON CONFLICT (source, external_payment_id) DO NOTHING
          RETURNING ${paymentColumns}
        `, [eventId, event.merchantId, source, externalPaymentId, currency, ticketCount, amountMinor, paidAt]);
        if (payment) {
          return payment;
        }
      }
      const [existing]: TicketPaymentInterface[] = await manager.query(`
        SELECT ${paymentColumns} FROM event_ticket_payments WHERE source = $1 AND external_payment_id = $2
      `, [source, externalPaymentId]);
      if (!existing) {
        return null;
      }
      if (existing.eventId !== eventId.toLowerCase() || existing.currency !== currency
        || existing.ticketCount !== ticketCount || existing.amountMinor !== String(amountMinor)
        || existing.paidAt.getTime() !== paidAt.getTime()) {
        throw new TicketPaymentError('This payment reference was already recorded with different details');
      }
      return existing;
    };
    return transaction ? record(transaction) : this.database.transaction(record);
  }

  recordRefund(paymentId: string, input: TicketRefundInputInterface, transaction?: EntityManager): Promise<TicketRefundInterface | null> {
    const record = async (manager: EntityManager) => {
      const [payment]: TicketPaymentInterface[] = await manager.query(`
        SELECT ${paymentColumns} FROM event_ticket_payments WHERE id = $1 FOR UPDATE
      `, [paymentId]);
      if (!payment) {
        return null;
      }
      const { externalRefundId, refundedTickets, amountMinor, refundedAt } = input;
      const [existing]: TicketRefundInterface[] = await manager.query(`
        SELECT ${refundColumns} FROM event_ticket_refunds WHERE payment_id = $1 AND external_refund_id = $2
      `, [paymentId, externalRefundId]);
      if (existing) {
        if (existing.refundedTickets !== refundedTickets || existing.amountMinor !== String(amountMinor)
          || existing.refundedAt.getTime() !== refundedAt.getTime()) {
          throw new TicketPaymentError('This refund reference was already recorded with different details');
        }
        return existing;
      }
      if (refundedAt < payment.paidAt) {
        throw new TicketPaymentError('A refund cannot precede its payment');
      }
      const [previous]: { tickets: string; amount: string }[] = await manager.query(`
        SELECT coalesce(sum(refunded_tickets), 0)::text AS tickets, coalesce(sum(amount_minor), 0)::text AS amount
        FROM event_ticket_refunds WHERE payment_id = $1
      `, [paymentId]);
      const totalTickets = BigInt(previous.tickets) + BigInt(refundedTickets);
      const totalAmount = BigInt(previous.amount) + BigInt(amountMinor);
      if (totalTickets > BigInt(payment.ticketCount) || totalAmount > BigInt(payment.amountMinor)) {
        throw new TicketPaymentError('Refunds cannot exceed the original amount or ticket count');
      }
      if (totalAmount === BigInt(payment.amountMinor) && totalTickets !== BigInt(payment.ticketCount)) {
        throw new TicketPaymentError('A full payment refund must also refund all remaining tickets');
      }
      const [refund]: TicketRefundInterface[] = await manager.query(`
        INSERT INTO event_ticket_refunds (payment_id, external_refund_id, refunded_tickets, amount_minor, refunded_at)
        VALUES ($1, $2, $3, $4, $5) RETURNING ${refundColumns}
      `, [paymentId, externalRefundId, refundedTickets, amountMinor, refundedAt]);
      return refund;
    };
    return transaction ? record(transaction) : this.database.transaction(record);
  }
}
