import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ConfigurePaymentCircuits1796036584219 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE payment_providers
        ADD COLUMN failure_threshold_percent integer NOT NULL DEFAULT 5 CHECK (failure_threshold_percent BETWEEN 1 AND 100),
        ADD COLUMN failure_window_seconds integer NOT NULL DEFAULT 30 CHECK (failure_window_seconds BETWEEN 5 AND 3600),
        ADD COLUMN minimum_outcomes integer NOT NULL DEFAULT 20 CHECK (minimum_outcomes BETWEEN 1 AND 10000),
        ADD COLUMN cooldown_seconds integer NOT NULL DEFAULT 30 CHECK (cooldown_seconds BETWEEN 1 AND 3600),
        ADD COLUMN verification_delay_ms integer NOT NULL DEFAULT 900 CHECK (verification_delay_ms BETWEEN 100 AND 30000);
      ALTER TABLE checkout_payment_attempts ADD COLUMN verification_delay_ms integer NOT NULL DEFAULT 900;
      CREATE TABLE payment_circuit_events (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        provider_code text NOT NULL REFERENCES payment_providers (code),
        action text NOT NULL CHECK (action IN ('opened', 'probe_started', 'reopened', 'closed')),
        attempts integer,
        failures integer,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE INDEX payment_circuit_events_occurred ON payment_circuit_events (occurred_at DESC, id DESC);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE payment_circuit_events;
      ALTER TABLE checkout_payment_attempts DROP COLUMN verification_delay_ms;
      ALTER TABLE payment_providers DROP COLUMN failure_threshold_percent, DROP COLUMN failure_window_seconds,
        DROP COLUMN minimum_outcomes, DROP COLUMN cooldown_seconds, DROP COLUMN verification_delay_ms;
    `);
  }
}
