import {
  EpsSqlDatabaseModule,
  EventViewRepository,
  MerchantEntity,
  MerchantRepository,
  EventEntity,
  EventRepository,
  EventImageEntity,
  EventImageRepository,
  EventAttendeeEntity,
  EventAttendanceRepository,
  EventLikeEntity,
  EventLikeRepository,
} from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';

const repositories = EpsSqlDatabaseModule.forFeature(
  [MerchantEntity, EventEntity, EventImageEntity, EventAttendeeEntity, EventLikeEntity],
  [
    MerchantRepository,
    EventRepository,
    EventImageRepository,
    EventAttendanceRepository,
    EventLikeRepository,
    EventViewRepository,
  ],
);

@Module({ imports: [repositories], exports: [EpsSqlDatabaseModule] })
export class DashboardRepositoriesModule {}
