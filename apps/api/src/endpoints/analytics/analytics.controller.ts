import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AnalyticsCaptureService } from './analytics-capture/analytics-capture.service';
import { AnalyticsBatchDto } from './dtos/analytics-batch.dto';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly capture: AnalyticsCaptureService) {}

  @Post('track')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  track(@Body() batch: AnalyticsBatchDto) {
    return this.capture.recordBatch(batch);
  }
}
