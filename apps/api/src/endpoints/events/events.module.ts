import { Module } from '@nestjs/common';
import { AuthenticationModule } from '../../common/authentication/authentication.module';
import { EventCatalogModule } from './event-catalog/event-catalog.module';
import { EventParticipationModule } from './event-participation/event-participation.module';
import { EventsController } from './events.controller';

@Module({
  imports: [AuthenticationModule, EventCatalogModule, EventParticipationModule],
  controllers: [EventsController],
})
export class EventsModule {}
