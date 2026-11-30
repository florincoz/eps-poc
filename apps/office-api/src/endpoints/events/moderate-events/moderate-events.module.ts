import { Module } from '@nestjs/common';
import { OfficeRepositoriesModule } from '../../../common/office-repositories.module';
import { ModerateEventsService } from './moderate-events.service';

@Module({
  imports: [OfficeRepositoriesModule],
  providers: [ModerateEventsService],
  exports: [ModerateEventsService],
})
export class ModerateEventsModule {}
