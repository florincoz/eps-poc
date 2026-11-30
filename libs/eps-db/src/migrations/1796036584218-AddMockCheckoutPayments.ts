import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMockCheckoutPayments1796036584218 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE payment_providers (
        code text PRIMARY KEY,
        name text NOT NULL,
        priority integer NOT NULL UNIQUE,
        enabled boolean NOT NULL DEFAULT true,
        mode text NOT NULL DEFAULT 'healthy' CHECK (mode IN (
          'healthy', 'unavailable', 'rate_limited', 'timeout_before_charge', 'timeout_after_charge', 'decline'
        )),
        latency_ms integer NOT NULL DEFAULT 1200 CHECK (latency_ms BETWEEN 100 AND 10000),
        open_until timestamptz,
        probe_id uuid,
        probe_until timestamptz,
        sample_since timestamptz
      );
      INSERT INTO payment_providers (code, name, priority)
      VALUES ('processor-a', 'Processor A', 1), ('processor-b', 'Processor B', 2);

      CREATE TABLE checkout_payments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id uuid NOT NULL REFERENCES events (id),
        customer_id uuid NOT NULL REFERENCES customers (id),
        hold_id uuid NOT NULL,
        inventory_id uuid NOT NULL,
        request_id uuid NOT NULL,
        items jsonb NOT NULL,
        currency varchar(3) NOT NULL,
        amount_minor bigint NOT NULL CHECK (amount_minor > 0),
        state text NOT NULL DEFAULT 'queued' CHECK (state IN (
          'queued', 'routing', 'authorizing', 'reconciling', 'captured', 'paid', 'failed', 'refunded'
        )),
        attempt_id uuid,
        message text,
        due_at timestamptz DEFAULT clock_timestamp(),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (event_id, customer_id, hold_id, request_id)
      );
      CREATE UNIQUE INDEX checkout_payments_one_live_hold ON checkout_payments (event_id, customer_id, hold_id)
        WHERE state NOT IN ('failed', 'refunded');
      CREATE INDEX checkout_payments_due ON checkout_payments (due_at, id) WHERE due_at IS NOT NULL;

      CREATE TABLE checkout_payment_attempts (
        id uuid PRIMARY KEY,
        checkout_id uuid NOT NULL REFERENCES checkout_payments (id),
        provider_code text NOT NULL REFERENCES payment_providers (code),
        mode text NOT NULL,
        reported_at timestamptz,
        technical_failure boolean,
        captured_at timestamptz,
        refunded_at timestamptz,
        UNIQUE (checkout_id, provider_code)
      );
      CREATE INDEX checkout_payment_attempts_health ON checkout_payment_attempts (provider_code, reported_at)
        WHERE technical_failure IS NOT NULL;
      ALTER TABLE checkout_payments ADD FOREIGN KEY (attempt_id) REFERENCES checkout_payment_attempts (id);

      CREATE TABLE issued_event_tickets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        checkout_id uuid NOT NULL REFERENCES checkout_payments (id),
        tier_id uuid NOT NULL REFERENCES event_ticket_tiers (id),
        ordinal integer NOT NULL CHECK (ordinal > 0),
        UNIQUE (checkout_id, tier_id, ordinal)
      );

      WITH permission AS (
        INSERT INTO permissions (code, name) VALUES ('billing.providers.manage', 'Manage mock payment providers')
        RETURNING id
      )
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT roles.id, permission.id FROM roles CROSS JOIN permission WHERE roles.code = 'office-admin';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'billing.providers.manage');
      DELETE FROM permissions WHERE code = 'billing.providers.manage';
      DROP TABLE issued_event_tickets;
      ALTER TABLE checkout_payments DROP CONSTRAINT checkout_payments_attempt_id_fkey;
      DROP TABLE checkout_payment_attempts;
      DROP TABLE checkout_payments;
      DROP TABLE payment_providers;
    `);
  }
}
