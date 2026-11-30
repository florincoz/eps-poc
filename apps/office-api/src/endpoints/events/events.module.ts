import { Module } from '@nestjs/common';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { EventsController } from './events.controller';
import { ModerateEventsModule } from './moderate-events/moderate-events.module';

@Module({
  imports: [OfficeAuthenticationModule, ModerateEventsModule],
  controllers: [EventsController],
})
export class EventsModule {}
