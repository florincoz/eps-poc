import { Module } from '@nestjs/common';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { PaymentProviderAnalyticsController, PaymentProvidersController } from './payment-providers.controller';
import { PaymentProvidersModule } from './payment-providers/payment-providers.module';
import { ResaleFeesController } from './resale-fees.controller';
import { ResaleFeesModule } from './resale-fees/resale-fees.module';
import { TicketFeesController } from './ticket-fees.controller';
import { TicketFeesModule } from './ticket-fees/ticket-fees.module';
import { TicketPaymentsController } from './ticket-payments.controller';
import { TicketPaymentsModule } from './ticket-payments/ticket-payments.module';

@Module({
  imports: [OfficeAuthenticationModule, TicketFeesModule, TicketPaymentsModule, PaymentProvidersModule, ResaleFeesModule],
  controllers: [
    TicketFeesController, TicketPaymentsController, PaymentProvidersController, PaymentProviderAnalyticsController, ResaleFeesController,
  ],
})
export class BillingModule {}
