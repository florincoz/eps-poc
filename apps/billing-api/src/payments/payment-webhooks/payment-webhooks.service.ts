import { createHmac, timingSafeEqual } from 'node:crypto';
import { PaymentWebhookRepository } from '@eps-nibiru/eps-db';
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { PaymentWebhookDto } from './dtos/payment-webhook.dto';

@Injectable()
export class PaymentWebhooksService {
  constructor(private readonly receipts: PaymentWebhookRepository) {}

  receive(provider: string, key: string, signature: string, rawBody: Buffer | undefined, event: PaymentWebhookDto) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(provider) || provider.length > 64 ||
      !/^[a-zA-Z0-9][a-zA-Z0-9:_.-]{0,127}$/.test(key) || key.startsWith('mock:')) {
      throw new BadRequestException('A valid provider and Idempotency-Key are required');
    }

    const secret = process.env[`BILLING_WEBHOOK_SECRET_${provider.toUpperCase().replaceAll('-', '_')}`];
    if (!secret || !rawBody || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
      throw new UnauthorizedException('Invalid payment webhook signature');
    }
    const digest = createHmac('sha256', secret).update(`${provider}.${key}.`).update(rawBody).digest();
    if (!timingSafeEqual(digest, Buffer.from(signature.slice(7), 'hex'))) {
      throw new UnauthorizedException('Invalid payment webhook signature');
    }

    return this.receipts.receive(provider, key, { attemptId: event.attemptId.toLowerCase(), outcome: event.outcome });
  }
}
