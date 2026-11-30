import { Module } from '@nestjs/common';
import { DashboardRepositoriesModule } from '../../../common/dashboard-repositories.module';
import { MerchantSessionModule } from '../../../common/authentication/merchant-session/merchant-session.module';
import { MerchantAccountsService } from './merchant-accounts.service';

@Module({
  imports: [DashboardRepositoriesModule, MerchantSessionModule],
  providers: [MerchantAccountsService],
  exports: [MerchantAccountsService],
})
export class MerchantAccountsModule {}
