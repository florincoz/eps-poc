import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQueryDto, trimText } from '@eps-nibiru/common';

export class SearchEventsDto extends PageQueryDto {
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(500)
  q?: string;
}
