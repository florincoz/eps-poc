import { Module } from '@nestjs/common';
import { EpsSqlDatabaseModule } from './eps-sql-database.module';
import { TicketTierRepository } from './repositories/ticket-tier.repository';

@Module({
  imports: [EpsSqlDatabaseModule.forFeature([], [TicketTierRepository])],
  exports: [EpsSqlDatabaseModule],
})
export class TicketTiersModule {}
