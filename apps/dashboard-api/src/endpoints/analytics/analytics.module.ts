import { AnalyticsReportsModule, RevenueReportsModule } from '@eps-nibiru/analytics';
import { Module } from '@nestjs/common';
import { MerchantAuthenticationModule } from '../../common/authentication/merchant-authentication.module';
import { AnalyticsController } from './analytics.controller';

@Module({
  imports: [MerchantAuthenticationModule, AnalyticsReportsModule, RevenueReportsModule],
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
