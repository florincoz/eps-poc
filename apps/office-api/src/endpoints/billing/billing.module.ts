import { Module } from '@nestjs/common';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { TicketFeesController } from './ticket-fees.controller';
import { TicketFeesModule } from './ticket-fees/ticket-fees.module';
import { TicketPaymentsController } from './ticket-payments.controller';
import { TicketPaymentsModule } from './ticket-payments/ticket-payments.module';

@Module({
  imports: [OfficeAuthenticationModule, TicketFeesModule, TicketPaymentsModule],
  controllers: [TicketFeesController, TicketPaymentsController],
})
export class BillingModule {}
