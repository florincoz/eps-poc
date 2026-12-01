import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTicketOwnershipAndGates1796036584220 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE events ADD COLUMN gate_revision integer NOT NULL DEFAULT 0,
        ADD COLUMN gates_frozen_at timestamptz, ADD COLUMN gate_coordinator_key text;
      ALTER TABLE issued_event_tickets ADD COLUMN owner_id uuid REFERENCES customers(id),
        ADD COLUMN credential_version integer NOT NULL DEFAULT 1 CHECK (credential_version > 0),
        ADD COLUMN credential_revision integer NOT NULL DEFAULT 1 CHECK (credential_revision > 0);
      UPDATE issued_event_tickets AS ticket SET owner_id = checkout.customer_id
      FROM checkout_payments AS checkout WHERE checkout.id = ticket.checkout_id;
      ALTER TABLE issued_event_tickets ALTER COLUMN owner_id SET NOT NULL;
      UPDATE events SET gate_revision = 1 WHERE EXISTS (
        SELECT 1 FROM checkout_payments AS checkout JOIN issued_event_tickets AS ticket ON ticket.checkout_id = checkout.id
        WHERE checkout.event_id = events.id
      );
      CREATE INDEX issued_event_tickets_owner ON issued_event_tickets (owner_id);
      CREATE INDEX checkout_payments_event_state ON checkout_payments (event_id, state);

      CREATE TABLE ticket_resale_listings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES events(id),
        ticket_id uuid NOT NULL REFERENCES issued_event_tickets(id), seller_id uuid NOT NULL REFERENCES customers(id),
        buyer_id uuid REFERENCES customers(id), payment_id uuid REFERENCES checkout_payments(id),
        face_value_minor bigint NOT NULL CHECK (face_value_minor > 0), price_minor bigint NOT NULL CHECK (price_minor > 0),
        fee_minor bigint NOT NULL CHECK (fee_minor >= 0 AND fee_minor <= price_minor),
        CHECK (price_minor * 100 <= face_value_minor * 110), currency varchar(3) NOT NULL,
        status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'pending', 'sold', 'canceled')),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(), sold_at timestamptz
      );
      CREATE UNIQUE INDEX ticket_resale_one_open_listing ON ticket_resale_listings(ticket_id) WHERE status IN ('available', 'pending');
      CREATE INDEX ticket_resale_listings_event ON ticket_resale_listings(event_id, status, created_at);
      ALTER TABLE checkout_payments ADD COLUMN resale_listing_id uuid REFERENCES ticket_resale_listings(id);

      CREATE TABLE event_gate_scans (
        id uuid PRIMARY KEY, event_id uuid NOT NULL REFERENCES events(id),
        ticket_id uuid NOT NULL UNIQUE REFERENCES issued_event_tickets(id), credential_version integer NOT NULL,
        sequence integer NOT NULL CHECK (sequence > 0), lane text NOT NULL, scanned_at timestamptz NOT NULL,
        UNIQUE(event_id, sequence)
      );
      WITH permission AS (
        INSERT INTO permissions(code, name) VALUES ('gates.manage', 'Provision venue gates and synchronize scans') RETURNING id
      ) INSERT INTO role_permissions(role_id, permission_id)
        SELECT roles.id, permission.id FROM roles CROSS JOIN permission WHERE roles.code = 'office-admin';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'gates.manage');
      DELETE FROM permissions WHERE code = 'gates.manage';
      DROP TABLE event_gate_scans;
      ALTER TABLE checkout_payments DROP COLUMN resale_listing_id;
      DROP TABLE ticket_resale_listings;
      DROP INDEX checkout_payments_event_state;
      ALTER TABLE issued_event_tickets DROP COLUMN owner_id, DROP COLUMN credential_version, DROP COLUMN credential_revision;
      ALTER TABLE events DROP COLUMN gate_revision, DROP COLUMN gates_frozen_at, DROP COLUMN gate_coordinator_key;
    `);
  }
}
