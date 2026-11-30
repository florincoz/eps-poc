import { Module } from '@nestjs/common';
import { DashboardRepositoriesModule } from '../../../common/dashboard-repositories.module';
import { ManageEventsService } from './manage-events.service';

@Module({
  imports: [DashboardRepositoriesModule],
  providers: [ManageEventsService],
  exports: [ManageEventsService],
})
export class ManageEventsModule {}
