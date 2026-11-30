import {
  CustomerEntity,
  CustomerEventHistoryEntity,
  CustomerEventHistoryRepository,
  CustomerLoginHistoryEntity,
  CustomerLoginHistoryRepository,
  CustomerRepository,
  EpsSqlDatabaseModule,
  EventAttendanceRepository,
  EventAttendeeEntity,
  EventEntity,
  EventImageEntity,
  EventImageRepository,
  EventLikeEntity,
  EventLikeRepository,
  EventRepository,
  EventViewRepository,
} from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';

const repositories = EpsSqlDatabaseModule.forFeature(
  [
    CustomerEntity,
    CustomerEventHistoryEntity,
    CustomerLoginHistoryEntity,
    EventEntity,
    EventAttendeeEntity,
    EventImageEntity,
    EventLikeEntity,
  ],
  [
    CustomerRepository,
    CustomerEventHistoryRepository,
    CustomerLoginHistoryRepository,
    EventRepository,
    EventAttendanceRepository,
    EventImageRepository,
    EventLikeRepository,
    EventViewRepository,
  ],
);

@Module({ imports: [repositories], exports: [EpsSqlDatabaseModule] })
export class ApiRepositoriesModule {}
