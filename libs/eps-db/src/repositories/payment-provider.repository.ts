import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { CheckoutPaymentAttemptInterface } from '../interfaces/checkout-payment-attempt.interface';
import type { PaymentProviderInterface } from '../interfaces/payment-provider.interface';

const providerColumns = `code, name, priority, enabled, mode, latency_ms AS "latencyMs",
  failure_threshold_percent AS "failureThresholdPercent", failure_window_seconds AS "failureWindowSeconds",
  minimum_outcomes AS "minimumOutcomes", cooldown_seconds AS "cooldownSeconds", verification_delay_ms AS "verificationDelayMs",
  open_until AS "openUntil", probe_id AS "probeId", probe_until AS "probeUntil", sample_since AS "sampleSince"`;
const attemptColumns = `id, provider_code AS "providerCode", mode, captured_at AS "capturedAt",
  reported_at AS "reportedAt", technical_failure AS "technicalFailure", verification_delay_ms AS "verificationDelayMs"`;

@Injectable()
export class PaymentProviderRepository {
  constructor(private readonly database: DataSource) {}

  list(): Promise<PaymentProviderInterface[]> {
    return this.database.query(`SELECT ${providerColumns} FROM payment_providers ORDER BY priority`);
  }

  async update(code: string, settings: Pick<PaymentProviderInterface, 'enabled' | 'mode' | 'latencyMs'> & Partial<Pick<
    PaymentProviderInterface, 'failureThresholdPercent' | 'failureWindowSeconds' | 'minimumOutcomes' | 'cooldownSeconds' | 'verificationDelayMs'
  >>) {
    const [provider]: PaymentProviderInterface[] = await this.database.query(`
      WITH updated AS (
        UPDATE payment_providers SET enabled = $2, mode = $3, latency_ms = $4,
          failure_threshold_percent = COALESCE($5, failure_threshold_percent), failure_window_seconds = COALESCE($6, failure_window_seconds),
          minimum_outcomes = COALESCE($7, minimum_outcomes), cooldown_seconds = COALESCE($8, cooldown_seconds),
          verification_delay_ms = COALESCE($9, verification_delay_ms)
        WHERE code = $1 RETURNING ${providerColumns}
      ) SELECT * FROM updated
    `, [code, settings.enabled, settings.mode, settings.latencyMs, settings.failureThresholdPercent, settings.failureWindowSeconds,
      settings.minimumOutcomes, settings.cooldownSeconds, settings.verificationDelayMs]);
    return provider ?? null;
  }

  async startAttempt(checkoutId: string, manager: EntityManager) {
    const [provider]: PaymentProviderInterface[] = await manager.query(`
      SELECT ${providerColumns} FROM payment_providers AS provider
      WHERE enabled AND (open_until IS NULL OR (
        open_until <= clock_timestamp() AND (probe_until IS NULL OR probe_until <= clock_timestamp())
      )) AND NOT EXISTS (
        SELECT 1 FROM checkout_payment_attempts AS attempt WHERE checkout_id = $1 AND attempt.provider_code = provider.code
      )
      ORDER BY priority LIMIT 1 FOR UPDATE
    `, [checkoutId]);
    if (!provider) return null;

    const id = randomUUID();
    await manager.query(`
      INSERT INTO checkout_payment_attempts (id, checkout_id, provider_code, mode, verification_delay_ms) VALUES ($1, $2, $3, $4, $5)
    `, [id, checkoutId, provider.code, provider.mode, provider.verificationDelayMs]);
    if (provider.openUntil) {
      await manager.query(`
        UPDATE payment_providers SET probe_id = $2, probe_until = clock_timestamp() + INTERVAL '30 seconds' WHERE code = $1
      `, [provider.code, id]);
      await this.recordCircuitEvent(provider.code, 'probe_started', manager);
    }
    return { id, latencyMs: provider.latencyMs };
  }

  async findAttempt(id: string, manager: EntityManager): Promise<CheckoutPaymentAttemptInterface> {
    const [attempt]: CheckoutPaymentAttemptInterface[] = await manager.query(`
      SELECT ${attemptColumns} FROM checkout_payment_attempts WHERE id = $1
    `, [id]);
    if (!attempt) throw new Error('Checkout payment attempt is missing');
    return attempt;
  }

  async reportAttempt(
    attempt: CheckoutPaymentAttemptInterface, technicalFailure: boolean | null, captured: boolean, manager: EntityManager,
  ): Promise<void> {
    const [provider]: PaymentProviderInterface[] = await manager.query(`
      SELECT ${providerColumns} FROM payment_providers WHERE code = $1 FOR UPDATE
    `, [attempt.providerCode]);
    await manager.query(`
      UPDATE checkout_payment_attempts
      SET reported_at = clock_timestamp(), technical_failure = $2,
          captured_at = CASE WHEN $3::boolean THEN clock_timestamp() ELSE NULL END
      WHERE id = $1
    `, [attempt.id, technicalFailure, captured]);

    if (provider.probeId === attempt.id) {
      if (technicalFailure) {
        await this.openCircuit(provider, 'reopened', manager);
      } else {
        await manager.query(`
          UPDATE payment_providers SET open_until = NULL, probe_id = NULL, probe_until = NULL,
              sample_since = clock_timestamp() WHERE code = $1
        `, [provider.code]);
        await this.recordCircuitEvent(provider.code, 'closed', manager);
      }
    } else if (technicalFailure !== null && !provider.openUntil) {
      const [sample]: { attempts: number; failures: number }[] = await manager.query(`
        SELECT count(*)::integer AS attempts, count(*) FILTER (WHERE technical_failure)::integer AS failures
        FROM checkout_payment_attempts WHERE provider_code = $1 AND technical_failure IS NOT NULL
          AND reported_at >= clock_timestamp() - make_interval(secs => $3)
          AND ($2::timestamptz IS NULL OR reported_at > $2)
      `, [provider.code, provider.sampleSince, provider.failureWindowSeconds]);
      if (sample.attempts >= provider.minimumOutcomes && sample.failures * 100 > sample.attempts * provider.failureThresholdPercent) {
        await this.openCircuit(provider, 'opened', manager, sample);
      }
    }
  }

  async refundAttempt(id: string, manager: EntityManager): Promise<void> {
    await manager.query(`UPDATE checkout_payment_attempts SET refunded_at = clock_timestamp() WHERE id = $1`, [id]);
  }

  async analytics() {
    const [outcomes, failures, circuitEvents, reroutes] = await Promise.all([
      this.database.query(`
        SELECT provider.code,
          count(*) FILTER (WHERE attempt.reported_at >= clock_timestamp() - INTERVAL '24 hours')::integer AS outcomes,
          count(*) FILTER (WHERE attempt.technical_failure AND attempt.reported_at >= clock_timestamp() - INTERVAL '24 hours')::integer AS failures,
          count(*) FILTER (WHERE attempt.technical_failure IS NULL AND attempt.reported_at >= clock_timestamp() - INTERVAL '24 hours')::integer AS declines,
          count(*) FILTER (WHERE attempt.technical_failure IS NOT NULL AND attempt.reported_at >= clock_timestamp() - make_interval(secs => provider.failure_window_seconds)
            AND (provider.sample_since IS NULL OR attempt.reported_at > provider.sample_since))::integer AS "sampleOutcomes",
          count(*) FILTER (WHERE attempt.technical_failure AND attempt.reported_at >= clock_timestamp() - make_interval(secs => provider.failure_window_seconds)
            AND (provider.sample_since IS NULL OR attempt.reported_at > provider.sample_since))::integer AS "sampleFailures"
        FROM payment_providers AS provider LEFT JOIN checkout_payment_attempts AS attempt ON attempt.provider_code = provider.code
          AND attempt.reported_at >= clock_timestamp() - INTERVAL '24 hours'
        GROUP BY provider.code
      `),
      this.database.query(`
        SELECT provider_code AS "providerCode", mode, count(*)::integer AS count FROM checkout_payment_attempts
        WHERE technical_failure AND reported_at >= clock_timestamp() - INTERVAL '24 hours'
        GROUP BY provider_code, mode ORDER BY provider_code, mode
      `),
      this.database.query(`
        SELECT id::text, provider_code AS "providerCode", action, attempts, failures, occurred_at AS "occurredAt"
        FROM payment_circuit_events WHERE occurred_at >= clock_timestamp() - INTERVAL '24 hours'
        ORDER BY occurred_at DESC, id DESC LIMIT 25
      `),
      this.database.query(`
        SELECT count(*)::integer AS count FROM (
          SELECT checkout_id FROM checkout_payment_attempts
          WHERE reported_at >= clock_timestamp() - INTERVAL '24 hours' GROUP BY checkout_id HAVING count(*) > 1
        ) AS retried
      `),
    ]);
    return { outcomes, failures, circuitEvents, reroutes: Number(reroutes[0]?.count ?? 0) };
  }

  private async openCircuit(
    provider: PaymentProviderInterface, action: 'opened' | 'reopened', manager: EntityManager, sample?: { attempts: number; failures: number },
  ): Promise<void> {
    await manager.query(`
      UPDATE payment_providers SET open_until = clock_timestamp() + make_interval(secs => $2), probe_id = NULL, probe_until = NULL
      WHERE code = $1
    `, [provider.code, provider.cooldownSeconds]);
    await this.recordCircuitEvent(provider.code, action, manager, sample);
  }

  private async recordCircuitEvent(
    code: string, action: string, manager: EntityManager, sample?: { attempts: number; failures: number },
  ): Promise<void> {
    await manager.query(`INSERT INTO payment_circuit_events (provider_code, action, attempts, failures) VALUES ($1, $2, $3, $4)`,
      [code, action, sample?.attempts ?? null, sample?.failures ?? null]);
  }
}
