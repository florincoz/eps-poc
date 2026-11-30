import {
  CustomerEntity,
  CustomerEventHistoryEntity,
  CustomerEventHistoryRepository,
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
  PermissionEntity,
  PermissionRepository,
  RoleEntity,
  RoleRepository,
  UserEntity,
  UserLoginEntity,
  UserLoginRepository,
  UserRepository,
} from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    EpsSqlDatabaseModule.forRoot(),
    EpsSqlDatabaseModule.forFeature(
      [
        UserEntity,
        UserLoginEntity,
        RoleEntity,
        PermissionEntity,
        EventEntity,
        EventAttendeeEntity,
        EventImageEntity,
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
        EventAttendanceRepository,
        EventImageRepository,
        EventLikeRepository,
        CustomerRepository,
        CustomerEventHistoryRepository,
      ],
    ),
  ],
})
export class AppModule {}
