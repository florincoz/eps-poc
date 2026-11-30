import { PageQueryDto } from '@eps-nibiru/common';
import { EventStatusEnum } from '@eps-nibiru/eps-db';
import { IsEnum, IsOptional } from 'class-validator';

export class ListEventsDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(EventStatusEnum)
  status?: EventStatusEnum;
}
