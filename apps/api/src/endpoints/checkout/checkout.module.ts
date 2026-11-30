import { Module } from '@nestjs/common';
import { AuthenticationModule } from '../../common/authentication/authentication.module';
import { CheckoutController } from './checkout.controller';
import { CustomerTicketPaymentModule } from './customer-ticket-payment/customer-ticket-payment.module';
import { ExpireTicketHoldsModule } from './expire-ticket-holds/expire-ticket-holds.module';
import { TicketCheckoutModule } from './ticket-checkout/ticket-checkout.module';

@Module({
  imports: [AuthenticationModule, TicketCheckoutModule, ExpireTicketHoldsModule, CustomerTicketPaymentModule],
  controllers: [CheckoutController],
})
export class CheckoutModule {}
