import { Module } from '@nestjs/common';
import { DashboardRepositoriesModule } from '../../dashboard-repositories.module';
import { MerchantSessionService } from './merchant-session.service';

@Module({
  imports: [DashboardRepositoriesModule],
  providers: [MerchantSessionService],
  exports: [MerchantSessionService],
})
export class MerchantSessionModule {}
