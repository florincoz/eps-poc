import { TicketInventoryModule } from '@eps-nibiru/common';
import { CheckoutPaymentsDataModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { CheckoutPaymentWorkerService } from './checkout-payment-worker.service';

@Module({ imports: [CheckoutPaymentsDataModule, TicketInventoryModule], providers: [CheckoutPaymentWorkerService] })
export class CheckoutPaymentWorkerModule {}
