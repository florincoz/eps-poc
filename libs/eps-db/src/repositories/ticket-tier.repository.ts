import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { TicketSaleEventInterface } from '../interfaces/ticket-sale-event.interface';
import type { TicketTierInputInterface } from '../interfaces/ticket-tier-input.interface';
import type { TicketTierInterface } from '../interfaces/ticket-tier.interface';

@Injectable()
export class TicketTierRepository {
  constructor(private readonly database: DataSource) {}

  async findMerchantEvent(eventId: string, merchantId: string, transaction?: EntityManager) {
    const manager = transaction ?? this.database.manager;
    const [event]: TicketSaleEventInterface[] = await manager.query(`
      SELECT status, ticket_inventory_id AS "inventoryId" FROM events
      WHERE id = $1 AND merchant_id = $2 AND deleted_at IS NULL
      ${transaction ? 'FOR UPDATE' : ''}
    `, [eventId, merchantId]);
    return event ?? null;
  }

  async findInventoryId(eventId: string, publishedOnly: boolean, manager = this.database.manager, lock = false): Promise<string | null> {
    const [event]: { inventoryId: string | null }[] = await manager.query(`
      SELECT ticket_inventory_id AS "inventoryId" FROM events
      WHERE id = $1 AND (NOT $2::boolean OR (status = 'published' AND deleted_at IS NULL AND gates_frozen_at IS NULL))
      ${lock ? 'FOR SHARE' : ''}
    `, [eventId, publishedOnly]);
    return event?.inventoryId ?? null;
  }

  async listInventoryIds(): Promise<string[]> {
    const rows: { inventoryId: string }[] = await this.database.query(`
      SELECT ticket_inventory_id AS "inventoryId" FROM events WHERE ticket_inventory_id IS NOT NULL
    `);
    return rows.map(({ inventoryId }) => inventoryId);
  }

  listTiers(eventId: string, manager = this.database.manager): Promise<TicketTierInterface[]> {
    return manager.query(`
      SELECT id, name, capacity, price_minor AS "priceMinor", currency,
        sale_starts_at AS "saleStartsAt", sale_ends_at AS "saleEndsAt"
      FROM event_ticket_tiers WHERE event_id = $1 ORDER BY position
    `, [eventId]);
  }

  withSetupTransaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.database.transaction(work);
  }

  async replaceTiers(eventId: string, tiers: TicketTierInputInterface[], manager: EntityManager): Promise<void> {
    await manager.query('DELETE FROM event_ticket_tiers WHERE event_id = $1', [eventId]);
    await manager.query(`
      INSERT INTO event_ticket_tiers (
        event_id, position, name, capacity, price_minor, currency, sale_starts_at, sale_ends_at
      )
      SELECT $1, tier.position, tier.name, tier.capacity, tier."priceMinor", tier.currency,
        tier."saleStartsAt", tier."saleEndsAt"
      FROM jsonb_to_recordset($2::jsonb) AS tier(
        position integer, name text, capacity integer, "priceMinor" integer, currency text,
        "saleStartsAt" timestamptz, "saleEndsAt" timestamptz
      )
    `, [eventId, JSON.stringify(tiers.map((tier, position) => ({ ...tier, position })))]);
  }

  async enableSales(eventId: string, inventoryId: string, manager: EntityManager): Promise<void> {
    await manager.query('UPDATE events SET ticket_inventory_id = $2 WHERE id = $1', [eventId, inventoryId]);
  }
}
