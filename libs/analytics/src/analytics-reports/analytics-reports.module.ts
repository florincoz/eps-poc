import { Module } from '@nestjs/common';
import { AnalyticsForecastModule } from '../analytics-forecast/analytics-forecast.module';
import { AnalyticsInsightsModule } from '../analytics-insights/analytics-insights.module';
import { AnalyticsRefreshModule } from '../analytics-refresh/analytics-refresh.module';
import { AnalyticsReportsService } from './analytics-reports.service';

@Module({
  imports: [AnalyticsForecastModule, AnalyticsInsightsModule, AnalyticsRefreshModule],
  providers: [AnalyticsReportsService],
  exports: [AnalyticsReportsService],
})
export class AnalyticsReportsModule {}
