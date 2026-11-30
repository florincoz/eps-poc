import { EpsSqlDatabaseModule, TicketPaymentRepository } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { TicketPaymentsService } from './ticket-payments.service';

@Module({
  imports: [EpsSqlDatabaseModule.forFeature([], [TicketPaymentRepository])],
  providers: [TicketPaymentsService],
  exports: [TicketPaymentsService],
})
export class TicketPaymentsModule {}
