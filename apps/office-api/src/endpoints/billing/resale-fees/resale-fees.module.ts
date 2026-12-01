import { CheckoutPaymentsDataModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { ResaleFeesService } from './resale-fees.service';

@Module({
  imports: [CheckoutPaymentsDataModule],
  providers: [ResaleFeesService],
  exports: [ResaleFeesService],
})
export class ResaleFeesModule {}
