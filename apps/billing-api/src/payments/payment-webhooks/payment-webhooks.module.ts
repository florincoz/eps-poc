import { CheckoutPaymentsDataModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { PaymentWebhooksController } from './payment-webhooks.controller';
import { PaymentWebhooksService } from './payment-webhooks.service';

@Module({
  imports: [CheckoutPaymentsDataModule],
  controllers: [PaymentWebhooksController],
  providers: [PaymentWebhooksService],
})
export class PaymentWebhooksModule {}
