import { AnalyticsQueryDto, AnalyticsReportsService } from '@eps-nibiru/analytics';
import type { SessionAccountInterface } from '@eps-nibiru/common';
import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { CurrentMerchant } from '../../common/authentication/current-merchant.decorator';
import { MerchantAuthGuard } from '../../common/authentication/merchant-auth.guard';

@Controller('analytics')
@UseGuards(MerchantAuthGuard)
export class AnalyticsController {
  constructor(private readonly reports: AnalyticsReportsService) {}

  @Get('overview')
  overview(@CurrentMerchant() merchant: SessionAccountInterface, @Query() query: AnalyticsQueryDto) {
    return this.reports.overview(merchant.id, query);
  }

  @Get('trends')
  trends(@CurrentMerchant() merchant: SessionAccountInterface, @Query() query: AnalyticsQueryDto) {
    return this.reports.trends(merchant.id, query);
  }

  @Get('events/:eventId')
  event(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.reports.event(merchant.id, eventId, query);
  }

  @Get('insights')
  insights(@CurrentMerchant() merchant: SessionAccountInterface, @Query() query: AnalyticsQueryDto) {
    return this.reports.insights(merchant.id, query);
  }
}
