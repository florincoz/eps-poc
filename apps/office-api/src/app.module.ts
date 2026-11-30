import { EpsSqlDatabaseModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { AuthModule } from './endpoints/auth/auth.module';
import { EventsModule } from './endpoints/events/events.module';

@Module({ imports: [EpsSqlDatabaseModule.forRoot(), AuthModule, EventsModule] })
export class AppModule {}
