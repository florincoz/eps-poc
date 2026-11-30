import { AnalyticsQueryDto, AnalyticsReportsService, RevenueReportsService } from '@eps-nibiru/analytics';
import type { SessionAccountInterface } from '@eps-nibiru/common';
import { Controller, Get, Header, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { CurrentMerchant } from '../../common/authentication/current-merchant.decorator';
import { MerchantAuthGuard } from '../../common/authentication/merchant-auth.guard';

@Controller('analytics')
@UseGuards(MerchantAuthGuard)
export class AnalyticsController {
  constructor(
    private readonly reports: AnalyticsReportsService,
    private readonly revenueReports: RevenueReportsService,
  ) {}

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

  @Get('revenue')
  @Header('Cache-Control', 'no-store')
  revenue(@CurrentMerchant() merchant: SessionAccountInterface, @Query() query: AnalyticsQueryDto) {
    return this.revenueReports.report(merchant.id, query);
  }
}
