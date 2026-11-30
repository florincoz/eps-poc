import { Module } from '@nestjs/common';
import { DashboardRepositoriesModule } from '../dashboard-repositories.module';
import { MerchantAuthGuard } from './merchant-auth.guard';
import { MerchantSessionModule } from './merchant-session/merchant-session.module';

@Module({
  imports: [DashboardRepositoriesModule, MerchantSessionModule],
  providers: [MerchantAuthGuard],
  exports: [DashboardRepositoriesModule, MerchantSessionModule, MerchantAuthGuard],
})
export class MerchantAuthenticationModule {}
