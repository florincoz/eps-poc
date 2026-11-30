import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { CheckoutPaymentWorkerModule } from './payments/checkout-payment-worker/checkout-payment-worker.module';

@Module({ imports: [EpsSqlDatabaseModule.forRoot(), CheckoutPaymentWorkerModule] })
export class AppModule {}
