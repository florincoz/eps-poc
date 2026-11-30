import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEventRevenue1796036584215 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE event_ticket_fee_rules (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
        event_id uuid REFERENCES events(id) ON DELETE RESTRICT,
        currency varchar(3) CHECK (currency ~ '^[A-Z]{3}$'),
        per_ticket_minor bigint CHECK (per_ticket_minor >= 0),
        effective_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CHECK ((currency IS NULL) = (per_ticket_minor IS NULL))
      );
      CREATE INDEX event_ticket_fee_rules_event_date
        ON event_ticket_fee_rules (event_id, merchant_id, effective_at DESC, id DESC)
        WHERE event_id IS NOT NULL;
      CREATE INDEX event_ticket_fee_rules_organizer_date
        ON event_ticket_fee_rules (merchant_id, effective_at DESC, id DESC) WHERE event_id IS NULL;

      CREATE TABLE event_ticket_payments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
        merchant_id uuid NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
        source varchar(50) NOT NULL,
        external_payment_id varchar(200) NOT NULL,
        currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
        ticket_count integer NOT NULL CHECK (ticket_count > 0),
        amount_minor bigint NOT NULL CHECK (amount_minor > 0),
        paid_at timestamptz NOT NULL,
        fee_rule_id bigint REFERENCES event_ticket_fee_rules(id) ON DELETE RESTRICT,
        recorded_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (source, external_payment_id)
      );
      CREATE INDEX event_ticket_payments_event_date ON event_ticket_payments (event_id, paid_at);
      CREATE INDEX event_ticket_payments_merchant_date ON event_ticket_payments (merchant_id, paid_at);

      CREATE TABLE event_ticket_refunds (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        payment_id uuid NOT NULL REFERENCES event_ticket_payments(id) ON DELETE RESTRICT,
        external_refund_id varchar(200) NOT NULL,
        refunded_tickets integer NOT NULL CHECK (refunded_tickets >= 0),
        amount_minor bigint NOT NULL CHECK (amount_minor > 0),
        refunded_at timestamptz NOT NULL,
        recorded_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (payment_id, external_refund_id)
      );
      CREATE INDEX event_ticket_refunds_date ON event_ticket_refunds (refunded_at);

      CREATE FUNCTION eps_event_revenue_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Revenue records are append-only';
      END;
      $$;
      CREATE TRIGGER event_ticket_payments_append_only
        BEFORE UPDATE OR DELETE OR TRUNCATE ON event_ticket_payments
        FOR EACH STATEMENT EXECUTE FUNCTION eps_event_revenue_append_only();
      CREATE TRIGGER event_ticket_refunds_append_only
        BEFORE UPDATE OR DELETE OR TRUNCATE ON event_ticket_refunds
        FOR EACH STATEMENT EXECUTE FUNCTION eps_event_revenue_append_only();
      CREATE TRIGGER event_ticket_fee_rules_append_only
        BEFORE UPDATE OR DELETE OR TRUNCATE ON event_ticket_fee_rules
        FOR EACH STATEMENT EXECUTE FUNCTION eps_event_revenue_append_only();

      WITH permissions AS (
        INSERT INTO permissions (code, name) VALUES
          ('billing.payments.write', 'Record ticket payments and refunds'),
          ('billing.revenue.read', 'Read revenue across organizers'),
          ('billing.fees.manage', 'Manage organizer and event fees')
        RETURNING id
      )
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT role.id, permissions.id FROM roles AS role CROSS JOIN permissions
      WHERE role.code = 'office-admin';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM permissions WHERE code IN ('billing.payments.write', 'billing.revenue.read', 'billing.fees.manage');
      DROP TABLE event_ticket_refunds, event_ticket_payments, event_ticket_fee_rules;
      DROP FUNCTION eps_event_revenue_append_only();
    `);
  }
}
