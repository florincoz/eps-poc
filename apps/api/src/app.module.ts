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
} from '@eps-nibiru/eps-db';
import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    OpenAiModule,
    EpsSqlDatabaseModule.forRoot(),
    EpsSqlDatabaseModule.forFeature(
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
      ],
    ),
  ],
})
export class AppModule {}
