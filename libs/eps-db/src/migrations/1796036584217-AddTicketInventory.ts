import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTicketInventory1796036584217 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE events ADD COLUMN ticket_inventory_id uuid;
      CREATE UNIQUE INDEX idx_events_ticket_inventory_id ON events (ticket_inventory_id)
        WHERE ticket_inventory_id IS NOT NULL;

      CREATE TABLE event_ticket_tiers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id uuid NOT NULL REFERENCES events (id),
        position integer NOT NULL CHECK (position >= 0),
        name varchar(120) NOT NULL CHECK (char_length(btrim(name)) > 0),
        capacity integer NOT NULL CHECK (capacity > 0),
        issued_quantity integer NOT NULL DEFAULT 0 CHECK (issued_quantity BETWEEN 0 AND capacity),
        price_minor integer NOT NULL CHECK (price_minor > 0),
        currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
        sale_starts_at timestamptz NOT NULL,
        sale_ends_at timestamptz NOT NULL CHECK (sale_ends_at > sale_starts_at),
        UNIQUE (event_id, position)
      );
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE event_ticket_tiers;
      ALTER TABLE events DROP COLUMN ticket_inventory_id;
    `);
  }
}
