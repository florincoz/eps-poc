import { AnalyticsReportsModule, RevenueReportsModule } from '@eps-nibiru/analytics';
import { Module } from '@nestjs/common';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { AnalyticsController } from './analytics.controller';

@Module({
  imports: [OfficeAuthenticationModule, AnalyticsReportsModule, RevenueReportsModule],
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
