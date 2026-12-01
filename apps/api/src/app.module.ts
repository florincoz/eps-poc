import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';
import { AnalyticsModule } from './endpoints/analytics/analytics.module';
import { AuthModule } from './endpoints/auth/auth.module';
import { CheckoutModule } from './endpoints/checkout/checkout.module';
import { EventsModule } from './endpoints/events/events.module';
import { TicketsModule } from './endpoints/tickets/tickets.module';

@Module({
  imports: [EpsSqlDatabaseModule.forRoot(), OpenAiModule, AuthModule, EventsModule, CheckoutModule, TicketsModule, AnalyticsModule],
})
export class AppModule {}
