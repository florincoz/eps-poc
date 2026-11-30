import {
  EpsSqlDatabaseModule,
  EventViewRepository,
  UserEntity,
  UserRepository,
  UserLoginEntity,
  UserLoginRepository,
  RoleEntity,
  RoleRepository,
  PermissionEntity,
  PermissionRepository,
  EventEntity,
  EventRepository,
  EventImageEntity,
  EventImageRepository,
  EventAttendeeEntity,
  EventAttendanceRepository,
  EventLikeEntity,
  EventLikeRepository,
  CustomerEntity,
  CustomerRepository,
  CustomerEventHistoryEntity,
  CustomerEventHistoryRepository,
} from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';

const repositories = EpsSqlDatabaseModule.forFeature(
  [
    UserEntity,
    UserLoginEntity,
    RoleEntity,
    PermissionEntity,
    EventEntity,
    EventImageEntity,
    EventAttendeeEntity,
    EventLikeEntity,
    CustomerEntity,
    CustomerEventHistoryEntity,
  ],
  [
    UserRepository,
    UserLoginRepository,
    RoleRepository,
    PermissionRepository,
    EventRepository,
    EventImageRepository,
    EventAttendanceRepository,
    EventLikeRepository,
    CustomerRepository,
    CustomerEventHistoryRepository,
    EventViewRepository,
  ],
);

@Module({ imports: [repositories], exports: [EpsSqlDatabaseModule] })
export class OfficeRepositoriesModule {}
