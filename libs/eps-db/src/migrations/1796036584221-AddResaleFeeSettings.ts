import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddResaleFeeSettings1796036584221 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ticket_resale_fee_settings (
        singleton boolean PRIMARY KEY DEFAULT TRUE CHECK (singleton),
        rate_basis_points integer NOT NULL CHECK (rate_basis_points BETWEEN 0 AND 10000),
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      INSERT INTO ticket_resale_fee_settings (rate_basis_points) VALUES (500);
      CREATE INDEX ticket_resale_completed_sales ON ticket_resale_listings (sold_at, event_id) WHERE status = 'sold';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX ticket_resale_completed_sales;
      DROP TABLE ticket_resale_fee_settings;
    `);
  }
}
