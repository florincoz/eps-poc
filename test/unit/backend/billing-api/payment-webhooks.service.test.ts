import { createHmac, randomUUID } from 'node:crypto';
import type { PaymentWebhookRepository } from '@eps-nibiru/eps-db';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaymentWebhooksService } from '../../../../apps/billing-api/src/payments/payment-webhooks/payment-webhooks.service';

describe('payment webhook authentication', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('binds the signature to the provider, idempotency key and exact request body', async () => {
    const receive = vi.fn().mockResolvedValue({ duplicate: false });
    const webhooks = new PaymentWebhooksService({ receive } as unknown as PaymentWebhookRepository);
    const secret = 'fixture-webhook-secret';
    const provider = 'processor-a';
    const key = 'webhook-123';
    const event = { attemptId: randomUUID(), outcome: 'succeeded' as const };
    const raw = Buffer.from(JSON.stringify(event));
    const signature = 'sha256=' + createHmac('sha256', secret).update(`${provider}.${key}.`).update(raw).digest('hex');
    vi.stubEnv('BILLING_WEBHOOK_SECRET_PROCESSOR_A', secret);
    vi.stubEnv('BILLING_WEBHOOK_SECRET_PROCESSOR_B', secret);

    expect(() => webhooks.receive(provider, 'modified-key', signature, raw, event)).toThrow('Invalid payment webhook signature');
    expect(() => webhooks.receive('processor-b', key, signature, raw, event)).toThrow('Invalid payment webhook signature');
    expect(() => webhooks.receive(provider, key, signature, Buffer.concat([raw, Buffer.from(' ')]), event))
      .toThrow('Invalid payment webhook signature');
    expect(() => webhooks.receive(provider, '', signature, raw, event)).toThrow('Idempotency-Key');
    expect(receive).not.toHaveBeenCalled();

    await expect(webhooks.receive(provider, key, signature, raw, event)).resolves.toEqual({ duplicate: false });
    expect(receive).toHaveBeenCalledWith(provider, key, event);
  });
});
