import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

const views = [
  'analytics_event_hourly',
  'analytics_search_hourly',
  'analytics_search_attribution',
  'analytics_journey_steps',
];

@Injectable()
export class AnalyticsRefreshService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AnalyticsRefreshService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly database: DataSource) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.refresh(), 60_000).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async refresh(): Promise<void> {
    try {
      await this.database.transaction('REPEATABLE READ', async (manager) => {
        const [state]: { due: boolean; initial: boolean }[] = await manager.query(`
          SELECT refreshed_at IS NULL OR refreshed_at <= now() - interval '1 hour' AS due,
            refreshed_at IS NULL AS initial FROM analytics_refresh_state
        `);
        if (!state.due) {
          return;
        }
        const [lock]: { acquired: boolean }[] = await manager.query(
          'SELECT pg_try_advisory_xact_lock(718143, 1) AS acquired',
        );
        if (!lock.acquired) {
          if (state.initial) {
            await manager.query('SELECT pg_advisory_xact_lock(718143, 1)');
          }
          return;
        }
        for (const view of views) {
          await manager.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY ${view}`);
        }
        await manager.query('UPDATE analytics_refresh_state SET refreshed_at = now()');
        await manager.query('DELETE FROM analytics_insight_cache WHERE expires_at <= now()');
      });
    } catch (error) {
      this.logger.warn(error instanceof Error ? error.message : 'Analytics refresh failed');
    }
  }
}
