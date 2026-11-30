import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { EventParticipationService } from './event-participation.service';

@Module({
  imports: [ApiRepositoriesModule],
  providers: [EventParticipationService],
  exports: [EventParticipationService],
})
export class EventParticipationModule {}
