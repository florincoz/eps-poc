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
  EventSearchDocumentEntity,
  EventSearchRepository,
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
    EventSearchDocumentEntity,
  ],
  [
    CustomerRepository,
    CustomerEventHistoryRepository,
    CustomerLoginHistoryRepository,
    EventRepository,
    EventAttendanceRepository,
    EventImageRepository,
    EventLikeRepository,
    EventSearchRepository,
    EventViewRepository,
  ],
);

@Module({ imports: [repositories], exports: [EpsSqlDatabaseModule] })
export class ApiRepositoriesModule {}
