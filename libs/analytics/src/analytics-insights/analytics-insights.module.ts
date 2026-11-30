import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';
import { AnalyticsInsightsService } from './analytics-insights.service';

@Module({
  imports: [OpenAiModule],
  providers: [AnalyticsInsightsService],
  exports: [AnalyticsInsightsService],
})
export class AnalyticsInsightsModule {}
