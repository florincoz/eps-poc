import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { AnalyticsModule } from './endpoints/analytics/analytics.module';
import { AuthModule } from './endpoints/auth/auth.module';
import { BillingModule } from './endpoints/billing/billing.module';
import { EventsModule } from './endpoints/events/events.module';
import { GatesModule } from './endpoints/gates/gates.module';
import { MissionControlModule } from './endpoints/mission-control/mission-control.module';

@Module({ imports: [EpsSqlDatabaseModule.forRoot(), AuthModule, EventsModule, AnalyticsModule, BillingModule, GatesModule, MissionControlModule] })
export class AppModule {}
