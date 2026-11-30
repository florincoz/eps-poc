import { PageQueryDto } from '@eps-nibiru/common';
import { EventStatusEnum } from '@eps-nibiru/eps-db';
import { IsEnum, IsIn, IsOptional } from 'class-validator';

export class ListEventsDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(EventStatusEnum)
  status?: EventStatusEnum;

  @IsOptional()
  @IsIn(['true'])
  quoteRequests?: 'true';
}
