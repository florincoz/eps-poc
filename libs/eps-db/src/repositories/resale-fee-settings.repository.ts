import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { ResaleFeeSettingsInterface } from '../interfaces/resale-fee-settings.interface';

const settingsColumns = 'rate_basis_points AS "rateBasisPoints", updated_at AS "updatedAt"';

@Injectable()
export class ResaleFeeSettingsRepository {
  constructor(private readonly database: DataSource) {}

  async get(transaction?: EntityManager): Promise<ResaleFeeSettingsInterface> {
    const [settings]: ResaleFeeSettingsInterface[] = await (transaction ?? this.database).query(`
      SELECT ${settingsColumns} FROM ticket_resale_fee_settings WHERE singleton
      ${transaction ? 'FOR SHARE' : ''}
    `);
    return settings;
  }

  async set(rateBasisPoints: number): Promise<ResaleFeeSettingsInterface> {
    const [settings]: ResaleFeeSettingsInterface[] = await this.database.query(`
      WITH updated AS (
        UPDATE ticket_resale_fee_settings SET rate_basis_points = $1, updated_at = clock_timestamp()
        WHERE singleton RETURNING ${settingsColumns}
      ) SELECT * FROM updated
    `, [rateBasisPoints]);
    return settings;
  }
}
