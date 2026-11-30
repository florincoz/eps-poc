import { AnalyticsReportsModule } from '@eps-nibiru/analytics';
import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import type { AuthenticatedRequestInterface } from '../../common/authentication/interfaces/authenticated-request.interface';
import { MerchantAuthenticationModule } from '../../common/authentication/merchant-authentication.module';
import { DraftEventModule } from './draft-event/draft-event.module';
import { EventsController } from './events.controller';
import { ManageEventsModule } from './manage-events/manage-events.module';

@Module({
  imports: [
    MerchantAuthenticationModule,
    ManageEventsModule,
    DraftEventModule,
    AnalyticsReportsModule,
    ThrottlerModule.forRoot([{
      limit: 12,
      ttl: 60_000,
      getTracker: (request: Partial<AuthenticatedRequestInterface>) => request.merchant?.id ?? request.ip ?? 'unknown',
    }]),
  ],
  controllers: [EventsController],
})
export class EventsModule {}
