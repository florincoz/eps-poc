import { AnalyticsQueryDto, AnalyticsReportsService, RevenueReportsService } from '@eps-nibiru/analytics';
import { Controller, Get, Header, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';

@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly reports: AnalyticsReportsService,
    private readonly revenueReports: RevenueReportsService,
  ) {}

  @Get('overview')
  @RequireOfficePermission('analytics.read')
  overview(@Query() query: AnalyticsQueryDto) {
    return this.reports.overview(null, query);
  }

  @Get('trends')
  @RequireOfficePermission('analytics.read')
  trends(@Query() query: AnalyticsQueryDto) {
    return this.reports.trends(null, query);
  }

  @Get('events/:eventId')
  @RequireOfficePermission('analytics.read')
  event(@Param('eventId', ParseUUIDPipe) eventId: string, @Query() query: AnalyticsQueryDto) {
    return this.reports.event(null, eventId, query);
  }

  @Get('insights')
  @RequireOfficePermission('analytics.read')
  insights(@Query() query: AnalyticsQueryDto) {
    return this.reports.insights(null, query);
  }

  @Get('revenue')
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('billing.revenue.read')
  revenue(@Query() query: AnalyticsQueryDto) {
    return this.revenueReports.report(null, query);
  }
}
