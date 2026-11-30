import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PageQueryDto, trimText } from '@eps-nibiru/common';

export class SearchEventsDto extends PageQueryDto {
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(500)
  q?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  searchCity?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  searchCategory?: string;
}
