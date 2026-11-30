import { EpsSqlDatabaseModule, EventRevenueRepository } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { RevenueReportsService } from './revenue-reports.service';

@Module({
  imports: [EpsSqlDatabaseModule.forFeature([], [EventRevenueRepository])],
  providers: [RevenueReportsService],
  exports: [RevenueReportsService],
})
export class RevenueReportsModule {}
