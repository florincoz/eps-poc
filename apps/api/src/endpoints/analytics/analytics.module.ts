import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AnalyticsCaptureModule } from './analytics-capture/analytics-capture.module';
import { AnalyticsController } from './analytics.controller';

@Module({
  imports: [AnalyticsCaptureModule, ThrottlerModule.forRoot([{ limit: 60, ttl: 60_000 }])],
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
