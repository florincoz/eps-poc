import { TicketCredentialsModule } from '@eps-nibiru/common';
import { CheckoutPaymentsDataModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { CustomerTicketPaymentModule } from '../../checkout/customer-ticket-payment/customer-ticket-payment.module';
import { TicketWalletService } from './ticket-wallet.service';

@Module({ imports: [CheckoutPaymentsDataModule, TicketCredentialsModule, CustomerTicketPaymentModule],
  providers: [TicketWalletService], exports: [TicketWalletService] })
export class TicketWalletModule {}
