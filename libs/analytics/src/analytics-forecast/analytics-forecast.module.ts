import { Module } from '@nestjs/common';
import { AnalyticsForecastService } from './analytics-forecast.service';

@Module({
  providers: [AnalyticsForecastService],
  exports: [AnalyticsForecastService],
})
export class AnalyticsForecastModule {}
