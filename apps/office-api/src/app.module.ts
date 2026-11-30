import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { AnalyticsModule } from './endpoints/analytics/analytics.module';
import { AuthModule } from './endpoints/auth/auth.module';
import { BillingModule } from './endpoints/billing/billing.module';
import { EventsModule } from './endpoints/events/events.module';

@Module({ imports: [EpsSqlDatabaseModule.forRoot(), AuthModule, EventsModule, AnalyticsModule, BillingModule] })
export class AppModule {}
