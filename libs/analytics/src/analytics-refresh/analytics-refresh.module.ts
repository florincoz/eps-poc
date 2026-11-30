import { Module } from '@nestjs/common';
import { AnalyticsRefreshService } from './analytics-refresh.service';

@Module({
  providers: [AnalyticsRefreshService],
  exports: [AnalyticsRefreshService],
})
export class AnalyticsRefreshModule {}
