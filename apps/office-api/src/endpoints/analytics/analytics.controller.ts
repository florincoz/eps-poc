import { AnalyticsQueryDto, AnalyticsReportsService } from '@eps-nibiru/analytics';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly reports: AnalyticsReportsService) {}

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
}
