import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { AnalyticsCardInteractionInterface } from '../interfaces/analytics-card-interaction.interface';
import type { AnalyticsSearchActivityInterface } from '../interfaces/analytics-search-activity.interface';

@Injectable()
export class AnalyticsCaptureRepository {
  constructor(private readonly database: DataSource) {}

  async recordSearch({
    rankedEventIds, sessionId, requestId, term, city, category,
  }: AnalyticsSearchActivityInterface): Promise<void> {
    await this.database.query(`
      WITH matches AS MATERIALIZED (
        SELECT id, merchant_id, lower(btrim(city)) AS city, lower(btrim(category)) AS category
        FROM events WHERE id = ANY($1::uuid[])
      ), activity AS (
        INSERT INTO analytics_activity
          (kind, session_id, request_id, query_text, search_city, search_category, result_count)
        SELECT 'search', $2, $3, $4,
          coalesce($5, CASE WHEN count(DISTINCT city) = 1 THEN min(city) END),
          coalesce($6, CASE WHEN count(DISTINCT category) = 1 THEN min(category) END),
          $7
        FROM matches
        ON CONFLICT DO NOTHING RETURNING id
      )
      INSERT INTO analytics_search_matches (search_id, event_id, merchant_id)
      SELECT activity.id, matches.id, matches.merchant_id FROM activity CROSS JOIN matches
    `, [rankedEventIds, sessionId, requestId, term, city, category, rankedEventIds.length]);
  }

  async recordDetailView(eventId: string, sessionId: string, requestId?: string): Promise<void> {
    await this.database.query(`
      INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, request_id)
      SELECT 'detail_view', id, merchant_id, $2, $3 FROM events WHERE id = $1
      ON CONFLICT DO NOTHING
    `, [eventId, sessionId, requestId]);
  }

  async recordCardInteractions(
    sessionId: string, interactions: AnalyticsCardInteractionInterface[],
  ): Promise<number> {
    const rows: { id: string }[] = await this.database.query(`
      INSERT INTO analytics_activity (kind, event_id, merchant_id, session_id, request_id, occurred_at)
      SELECT interaction.kind, event.id, event.merchant_id, $1, interaction.id,
        greatest(now() - interval '24 hours',
          least(coalesce(to_timestamp(interaction."occurredAtMs" / 1000), now()), now()))
      FROM jsonb_to_recordset($2::jsonb)
        AS interaction(id uuid, "eventId" uuid, kind text, "occurredAtMs" double precision)
      JOIN events AS event ON event.id = interaction."eventId"
      WHERE event.status = 'published' AND event.deleted_at IS NULL
      ORDER BY interaction.id
      ON CONFLICT DO NOTHING RETURNING id
    `, [sessionId, JSON.stringify(interactions)]);
    return rows.length;
  }

  runTrackedMutation(
    sessionId: string,
    receiptKey: Buffer | undefined,
    action: string,
    mutate: (manager: EntityManager) => Promise<void>,
  ): Promise<boolean> {
    return this.database.transaction(async (manager) => {
      if (receiptKey) {
        const inserted: { action: string }[] = await manager.query(`
          INSERT INTO analytics_mutation_receipts (key_hash, action) VALUES ($1, $2)
          ON CONFLICT DO NOTHING RETURNING action
        `, [receiptKey, action]);
        if (inserted.length === 0) {
          const [receipt]: { action: string }[] = await manager.query(
            'SELECT action FROM analytics_mutation_receipts WHERE key_hash = $1', [receiptKey],
          );
          return receipt.action === action;
        }
      }
      await manager.query("SELECT set_config('eps.analytics_session', $1, true)", [sessionId]);
      await mutate(manager);
      return true;
    });
  }
}
