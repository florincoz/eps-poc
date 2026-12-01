import { Module } from '@nestjs/common';
import { EpsSqlDatabaseModule } from './eps-sql-database.module';
import { EventGatesRepository } from './repositories/event-gates.repository';

@Module({ imports: [EpsSqlDatabaseModule.forFeature([], [EventGatesRepository])], exports: [EpsSqlDatabaseModule] })
export class EventGatesDataModule {}
