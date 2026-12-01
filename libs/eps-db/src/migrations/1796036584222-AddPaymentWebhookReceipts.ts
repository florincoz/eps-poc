import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPaymentWebhookReceipts1796036584222 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE payment_webhook_receipts (
        provider_code text NOT NULL REFERENCES payment_providers (code),
        idempotency_key text NOT NULL,
        attempt_id uuid NOT NULL REFERENCES checkout_payment_attempts (id),
        outcome text NOT NULL CHECK (outcome IN ('succeeded', 'failed', 'unavailable')),
        received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (provider_code, idempotency_key)
      );
      CREATE INDEX payment_webhook_receipts_attempt ON payment_webhook_receipts (attempt_id);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE payment_webhook_receipts');
  }
}
