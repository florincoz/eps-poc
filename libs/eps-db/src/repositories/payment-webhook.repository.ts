import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { CheckoutPaymentInterface } from '../interfaces/checkout-payment.interface';
import type { PaymentWebhookInterface } from '../interfaces/payment-webhook.interface';
import { PaymentProviderRepository } from './payment-provider.repository';

@Injectable()
export class PaymentWebhookRepository {
  constructor(
    private readonly database: DataSource,
    private readonly providers: PaymentProviderRepository,
  ) {}

  async receive(provider: string, key: string, event: PaymentWebhookInterface) {
    return this.database.transaction(async (manager) => {
      // Take the same checkout lock as the worker before reading or writing an outcome.
      const [checkout]: Pick<CheckoutPaymentInterface, 'id' | 'attemptId' | 'state'>[] = await manager.query(`
        SELECT id, attempt_id AS "attemptId", state FROM checkout_payments
        WHERE id = (SELECT checkout_id FROM checkout_payment_attempts WHERE id = $1 AND provider_code = $2)
        FOR UPDATE
      `, [event.attemptId, provider]);
      if (!checkout) throw new NotFoundException('Payment attempt was not found for this provider');

      const duplicate = await this.record(provider, key, event, manager);
      if (duplicate) return { duplicate };
      const attempt = await this.providers.findAttempt(event.attemptId, manager);
      // The persisted attempt also covers deliveries for checkouts created before receipt tracking.
      const reportedOutcome = attempt.capturedAt ? 'succeeded' : attempt.reportedAt
        ? (attempt.technicalFailure ? 'unavailable' : 'failed') : null;
      const priorOutcome = await this.findOutcome(event.attemptId, manager, key);
      const knownOutcome = reportedOutcome ?? priorOutcome;
      if (knownOutcome && knownOutcome !== event.outcome) {
        throw new ConflictException('This payment attempt already has a different outcome');
      }

      const canApply = checkout.attemptId === event.attemptId &&
        (checkout.state === 'authorizing' || checkout.state === 'reconciling');
      if (canApply) {
        await manager.query('UPDATE checkout_payments SET due_at = clock_timestamp() WHERE id = $1', [checkout.id]);
      } else if (!knownOutcome) {
        throw new ConflictException('This payment attempt is no longer active');
      }
      return { duplicate };
    });
  }

  async findOutcome(attemptId: string, manager: EntityManager, excludedKey?: string) {
    const [existing]: PaymentWebhookInterface[] = await manager.query(`
      SELECT outcome FROM payment_webhook_receipts WHERE attempt_id = $1 AND idempotency_key IS DISTINCT FROM $2 LIMIT 1
    `, [attemptId, excludedKey ?? null]);
    return existing?.outcome ?? null;
  }

  async recordSimulated(provider: string, event: PaymentWebhookInterface, manager: EntityManager): Promise<void> {
    await this.record(provider, `mock:${event.attemptId}`, event, manager);
  }

  private async record(provider: string, key: string, event: PaymentWebhookInterface, manager: EntityManager): Promise<boolean> {
    const inserted: { key: string }[] = await manager.query(`
      WITH inserted AS (
        INSERT INTO payment_webhook_receipts (provider_code, idempotency_key, attempt_id, outcome)
        VALUES ($1, $2, $3, $4) ON CONFLICT (provider_code, idempotency_key) DO NOTHING RETURNING idempotency_key AS key
      ) SELECT key FROM inserted
    `, [provider, key, event.attemptId, event.outcome]);
    if (inserted.length) return false;

    const [existing]: PaymentWebhookInterface[] = await manager.query(`
      SELECT attempt_id AS "attemptId", outcome FROM payment_webhook_receipts WHERE provider_code = $1 AND idempotency_key = $2
    `, [provider, key]);
    if (existing.attemptId !== event.attemptId || existing.outcome !== event.outcome) {
      throw new ConflictException('This idempotency key was already used for a different payment event');
    }
    return true;
  }
}
