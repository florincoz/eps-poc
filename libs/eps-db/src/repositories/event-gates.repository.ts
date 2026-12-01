import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { VenueScanInterface } from '../interfaces/venue-scan.interface';

@Injectable()
export class EventGatesRepository {
  constructor(private readonly database: DataSource) {}

  async snapshot(eventId: string, coordinatorKey: string, sinceRevision: number, finalize: boolean) {
    return this.database.transaction(async (manager) => {
      const [event]: { name: string; revision: number; frozenAt: Date | null; coordinatorKey: string | null; validUntil: Date }[] = await manager.query(`
        SELECT name, gate_revision AS revision, gates_frozen_at AS "frozenAt", gate_coordinator_key AS "coordinatorKey",
          COALESCE(ends_at, starts_at + INTERVAL '12 hours') AS "validUntil"
        FROM events WHERE id = $1 AND deleted_at IS NULL AND status = 'published' AND ticket_inventory_id IS NOT NULL FOR UPDATE
      `, [eventId]);
      if (!event) throw new NotFoundException('Paid event not found');
      if (event.validUntil.getTime() <= Date.now()) throw new ConflictException('This event has ended');
      if (event.coordinatorKey && event.coordinatorKey !== coordinatorKey) throw new ConflictException('This event already has a venue coordinator');
      if (sinceRevision > event.revision) throw new ConflictException('The venue has an unknown roster revision');

      let frozenAt = event.frozenAt;
      if (finalize && !frozenAt) {
        const [{ pending }]: { pending: boolean }[] = await manager.query(`
          SELECT EXISTS (SELECT 1 FROM checkout_payments WHERE event_id = $1 AND state NOT IN ('paid', 'failed', 'refunded')) AS pending
        `, [eventId]);
        if (pending) throw new ConflictException('Wait for pending checkouts before finalizing the gate roster');
        await manager.query(`UPDATE ticket_resale_listings SET status = 'canceled' WHERE event_id = $1 AND status = 'available'`, [eventId]);
        const [frozen]: { frozenAt: Date }[] = await manager.query(`
          WITH event AS (UPDATE events SET gates_frozen_at = clock_timestamp() WHERE id = $1 RETURNING gates_frozen_at)
          SELECT gates_frozen_at AS "frozenAt" FROM event
        `, [eventId]);
        frozenAt = frozen.frozenAt;
      }
      if (!event.coordinatorKey) await manager.query('UPDATE events SET gate_coordinator_key = $2 WHERE id = $1', [eventId, coordinatorKey]);

      const tickets: { ticketId: string; version: number }[] = await manager.query(`
        SELECT ticket.id AS "ticketId", ticket.credential_version AS version FROM issued_event_tickets AS ticket
        JOIN event_ticket_tiers AS tier ON tier.id = ticket.tier_id
        WHERE tier.event_id = $1 AND ticket.credential_revision > $2 ORDER BY ticket.id
      `, [eventId, sinceRevision]);
      return {
        kind: 'venue-roster', eventId, eventName: event.name, baseRevision: sinceRevision,
        revision: event.revision, frozenAt: frozenAt?.getTime() ?? null, validUntil: event.validUntil.getTime(), tickets,
      };
    });
  }

  async coordinator(eventId: string): Promise<string> {
    const [event]: { key: string }[] = await this.database.query(`
      SELECT gate_coordinator_key AS key FROM events WHERE id = $1 AND gates_frozen_at IS NOT NULL
    `, [eventId]);
    if (!event?.key) throw new NotFoundException('A finalized venue roster is required');
    return event.key;
  }

  async sync(eventId: string, scans: VenueScanInterface[]) {
    return this.database.transaction(async (manager) => {
      const [event]: { frozenAt: Date; validUntil: Date }[] = await manager.query(`
        SELECT gates_frozen_at AS "frozenAt", COALESCE(ends_at, starts_at + INTERVAL '12 hours') AS "validUntil"
        FROM events WHERE id = $1 AND gates_frozen_at IS NOT NULL FOR UPDATE
      `, [eventId]);
      if (!event) throw new NotFoundException('A finalized venue roster is required');
      const [{ sequence }]: { sequence: number }[] = await manager.query(`
        SELECT COALESCE(max(sequence), 0)::integer AS sequence FROM event_gate_scans WHERE event_id = $1
      `, [eventId]);
      const previous: VenueScanInterface[] = await manager.query(`
        SELECT id, ticket_id AS "ticketId", credential_version AS version, sequence, lane,
          (EXTRACT(EPOCH FROM scanned_at) * 1000)::double precision AS "scannedAt"
        FROM event_gate_scans WHERE event_id = $1 AND sequence = ANY($2::integer[])
      `, [eventId, scans.map((scan) => scan.sequence)]);
      let through = sequence;
      const pending = scans.filter((scan) => {
        if (scan.sequence <= sequence) {
          const known = previous.find((entry) => entry.sequence === scan.sequence);
          if (!known || known.id !== scan.id || known.ticketId !== scan.ticketId || known.version !== scan.version
            || known.lane !== scan.lane || known.scannedAt !== scan.scannedAt) throw new ConflictException('A scan differs from its earlier sync');
          return false;
        }
        if (scan.sequence !== through + 1) throw new ConflictException('Sync the missing scan batch first');
        if (scan.scannedAt < event.frozenAt.getTime() - 30_000 || scan.scannedAt > event.validUntil.getTime()) {
          throw new BadRequestException('Scan time is outside the venue admission window');
        }
        through = scan.sequence;
        return true;
      });
      const inserted: { id: string }[] = await manager.query(`
        INSERT INTO event_gate_scans (id, event_id, ticket_id, credential_version, sequence, lane, scanned_at)
        SELECT scan.id, $1, scan."ticketId", scan.version, scan.sequence, scan.lane, to_timestamp(scan."scannedAt" / 1000.0)
        FROM jsonb_to_recordset($2::jsonb) AS scan(id uuid, "ticketId" uuid, version integer, sequence integer, lane text, "scannedAt" bigint)
        JOIN issued_event_tickets AS ticket ON ticket.id = scan."ticketId" AND ticket.credential_version = scan.version
        JOIN event_ticket_tiers AS tier ON tier.id = ticket.tier_id AND tier.event_id = $1
        ON CONFLICT DO NOTHING RETURNING id
      `, [eventId, JSON.stringify(pending)]);
      if (inserted.length !== pending.length) throw new ConflictException('The batch contains an invalid or previously admitted ticket');
      return { through, imported: inserted.length };
    });
  }
}
