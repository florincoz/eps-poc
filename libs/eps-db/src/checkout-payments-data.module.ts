import { Module } from '@nestjs/common';
import { EpsSqlDatabaseModule } from './eps-sql-database.module';
import { CheckoutPaymentRepository } from './repositories/checkout-payment.repository';
import { PaymentProviderRepository } from './repositories/payment-provider.repository';
import { PaymentWebhookRepository } from './repositories/payment-webhook.repository';
import { ResaleFeeSettingsRepository } from './repositories/resale-fee-settings.repository';
import { TicketPaymentRepository } from './repositories/ticket-payment.repository';
import { TicketResaleRepository } from './repositories/ticket-resale.repository';

@Module({
  imports: [EpsSqlDatabaseModule.forFeature([], [
    CheckoutPaymentRepository, PaymentProviderRepository, PaymentWebhookRepository,
    TicketPaymentRepository, TicketResaleRepository, ResaleFeeSettingsRepository,
  ])],
  exports: [EpsSqlDatabaseModule],
})
export class CheckoutPaymentsDataModule {}
