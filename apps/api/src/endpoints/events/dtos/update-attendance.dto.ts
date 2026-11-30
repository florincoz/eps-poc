import { EventAttendanceStatusEnum } from '@eps-nibiru/eps-db';
import { IsEnum } from 'class-validator';

export class UpdateAttendanceDto {
  @IsEnum(EventAttendanceStatusEnum)
  status!: EventAttendanceStatusEnum;
}
