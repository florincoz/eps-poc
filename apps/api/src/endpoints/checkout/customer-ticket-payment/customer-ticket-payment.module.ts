import { TicketInventoryModule } from '@eps-nibiru/common';
import { CheckoutPaymentsDataModule, TicketTiersModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { CustomerTicketPaymentService } from './customer-ticket-payment.service';

@Module({
  imports: [CheckoutPaymentsDataModule, TicketTiersModule, TicketInventoryModule],
  providers: [CustomerTicketPaymentService],
  exports: [CustomerTicketPaymentService],
})
export class CustomerTicketPaymentModule {}
