import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { TicketFeeInputInterface } from '../interfaces/ticket-fee-input.interface';
import type { TicketFeeRateInterface } from '../interfaces/ticket-fee-rate.interface';
import type { TicketFeeTargetInterface } from '../interfaces/ticket-fee-target.interface';
import { lockOrganizerRevenue } from './organizer-revenue-lock.utils';

type ResolvedTarget = { merchantId: string; eventId: string | null };
type FeeRevision = {
  eventId: string | null;
  perTicketMinor: string | null;
  currency: string | null;
  effectiveAt: Date;
};

@Injectable()
export class TicketFeeRepository {
  constructor(private readonly database: DataSource) {}

  async get(target: TicketFeeTargetInterface) {
    const manager = this.database.manager;
    const resolved = await this.findTarget(manager, target);
    return resolved ? this.settings(manager, resolved) : null;
  }

  set(target: TicketFeeTargetInterface, fee: TicketFeeInputInterface | null) {
    return this.database.transaction(async (manager) => {
      const resolved = await this.findTarget(manager, target, true);
      if (!resolved) {
        return null;
      }
      await lockOrganizerRevenue(manager, resolved.merchantId);
      const current = await this.settings(manager, resolved);
      if (current.configuredFee?.perTicketMinor === fee?.perTicketMinor.toString()
        && current.configuredFee?.currency === fee?.currency) {
        return current;
      }
      await manager.query(`
        INSERT INTO event_ticket_fee_rules (merchant_id, event_id, currency, per_ticket_minor)
        VALUES ($1, $2, $3, $4)
      `, [resolved.merchantId, resolved.eventId, fee?.currency, fee?.perTicketMinor]);
      return this.settings(manager, resolved);
    });
  }

  private async findTarget(manager: EntityManager, target: TicketFeeTargetInterface, lock = false) {
    const sql = target.type === 'event'
      ? `SELECT merchant_id AS "merchantId", id AS "eventId" FROM events
         WHERE id = $1 AND merchant_id IS NOT NULL AND deleted_at IS NULL${lock ? ' FOR SHARE' : ''}`
      : 'SELECT id AS "merchantId", NULL::uuid AS "eventId" FROM merchants WHERE id = $1';
    const [resolved]: ResolvedTarget[] = await manager.query(sql, [target.id]);
    return resolved;
  }

  private async settings(manager: EntityManager, target: ResolvedTarget) {
    const revisions: FeeRevision[] = await manager.query(`
      SELECT DISTINCT ON (event_id) event_id AS "eventId", currency, per_ticket_minor::text AS "perTicketMinor",
        effective_at AS "effectiveAt"
      FROM event_ticket_fee_rules WHERE merchant_id = $1 AND (event_id IS NULL OR event_id = $2)
      ORDER BY event_id, effective_at DESC, id DESC
    `, [target.merchantId, target.eventId]);
    const organizerFee = this.rate(revisions.find((revision) => revision.eventId === null));
    const configuredFee = target.eventId
      ? this.rate(revisions.find((revision) => revision.eventId === target.eventId))
      : organizerFee;
    const effectiveRate = configuredFee ?? organizerFee;
    const source = target.eventId && configuredFee ? 'event' : 'organizer';
    return {
      ...target,
      configuredFee,
      effectiveFee: effectiveRate ? { ...effectiveRate, source } : null,
    };
  }

  private rate(revision: FeeRevision | undefined): TicketFeeRateInterface | null {
    if (!revision || revision.perTicketMinor === null || revision.currency === null) {
      return null;
    }
    return { perTicketMinor: revision.perTicketMinor, currency: revision.currency, effectiveAt: revision.effectiveAt };
  }
}
