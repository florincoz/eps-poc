import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthenticationModule } from '../../common/authentication/authentication.module';
import { EventCatalogModule } from './event-catalog/event-catalog.module';
import { EventParticipationModule } from './event-participation/event-participation.module';
import { EventsController } from './events.controller';
import { IndexEventEmbeddingsModule } from './index-event-embeddings/index-event-embeddings.module';

@Module({
  imports: [
    AuthenticationModule,
    EventCatalogModule,
    EventParticipationModule,
    IndexEventEmbeddingsModule,
    ThrottlerModule.forRoot({
      throttlers: [{ limit: 30, ttl: 60_000 }],
      skipIf: (context) => !context.switchToHttp().getRequest<Request>().query.q,
    }),
  ],
  controllers: [EventsController],
})
export class EventsModule {}
