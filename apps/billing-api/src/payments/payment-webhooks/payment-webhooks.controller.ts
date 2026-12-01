import { Body, Controller, Headers, HttpCode, Param, Post, Req, ValidationPipe, type RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PaymentWebhookDto } from './dtos/payment-webhook.dto';
import { PaymentWebhooksService } from './payment-webhooks.service';

@Controller('payments/webhooks')
export class PaymentWebhooksController {
  constructor(private readonly webhooks: PaymentWebhooksService) {}

  @Post(':provider')
  @HttpCode(200)
  receive(
    @Param('provider') provider: string,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-payment-signature') signature: string | undefined,
    @Req() request: RawBodyRequest<Request>,
    @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })) event: PaymentWebhookDto,
  ) {
    return this.webhooks.receive(provider, key ?? '', signature ?? '', request.rawBody, event);
  }
}
