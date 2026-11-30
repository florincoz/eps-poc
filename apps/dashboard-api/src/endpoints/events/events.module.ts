import { Module } from '@nestjs/common';
import { MerchantAuthenticationModule } from '../../common/authentication/merchant-authentication.module';
import { EventsController } from './events.controller';
import { ManageEventsModule } from './manage-events/manage-events.module';

@Module({
  imports: [MerchantAuthenticationModule, ManageEventsModule],
  controllers: [EventsController],
})
export class EventsModule {}
