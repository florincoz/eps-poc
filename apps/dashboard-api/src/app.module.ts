import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { AnalyticsModule } from './endpoints/analytics/analytics.module';
import { AuthModule } from './endpoints/auth/auth.module';
import { EventsModule } from './endpoints/events/events.module';
import { TicketSetupModule } from './endpoints/ticket-setup/ticket-setup.module';

@Module({ imports: [EpsSqlDatabaseModule.forRoot(), AuthModule, EventsModule, TicketSetupModule, AnalyticsModule] })
export class AppModule {}
