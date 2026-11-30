import { EpsSqlDatabaseModule, TicketFeeRepository } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { TicketFeesService } from './ticket-fees.service';

@Module({
  imports: [EpsSqlDatabaseModule.forFeature([], [TicketFeeRepository])],
  providers: [TicketFeesService],
  exports: [TicketFeesService],
})
export class TicketFeesModule {}
