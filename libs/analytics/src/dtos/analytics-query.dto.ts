import { trimText } from '@eps-nibiru/common';
import { Transform } from 'class-transformer';
import { IsDateString, IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';

export class AnalyticsQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;

  @IsOptional()
  @IsUUID()
  eventId?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  city?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  category?: string;
}
