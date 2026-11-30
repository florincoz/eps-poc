import { trimText } from '@eps-nibiru/common';
import { Transform } from 'class-transformer';
import { IsString, IsTimeZone, Length, MaxLength } from 'class-validator';

export class DescribeEventDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 4000)
  description!: string;

  @IsTimeZone()
  @MaxLength(100)
  timeZone!: string;
}
