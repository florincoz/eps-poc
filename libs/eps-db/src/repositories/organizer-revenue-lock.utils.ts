import type { EntityManager } from 'typeorm';

export async function lockOrganizerRevenue(manager: EntityManager, merchantId: string): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 718144))', [merchantId]);
}
