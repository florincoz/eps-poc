import { CheckoutPaymentsDataModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { PaymentProvidersService } from './payment-providers.service';

@Module({
  imports: [CheckoutPaymentsDataModule],
  providers: [PaymentProvidersService],
  exports: [PaymentProvidersService],
})
export class PaymentProvidersModule {}
