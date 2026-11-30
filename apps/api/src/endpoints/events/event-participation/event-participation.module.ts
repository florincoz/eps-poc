import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { AnalyticsCaptureModule } from '../../analytics/analytics-capture/analytics-capture.module';
import { EventParticipationService } from './event-participation.service';

@Module({
  imports: [ApiRepositoriesModule, AnalyticsCaptureModule],
  providers: [EventParticipationService],
  exports: [EventParticipationService],
})
export class EventParticipationModule {}
