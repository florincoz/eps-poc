import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { CheckoutPaymentWorkerModule } from './payments/checkout-payment-worker/checkout-payment-worker.module';
import { PaymentWebhooksModule } from './payments/payment-webhooks/payment-webhooks.module';

@Module({ imports: [EpsSqlDatabaseModule.forRoot(), CheckoutPaymentWorkerModule, PaymentWebhooksModule] })
export class AppModule {}
