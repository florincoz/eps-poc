import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { trimText } from '@eps-nibiru/common';

const dateTimeWithOffset = /T.*(?:Z|[+-]\d{2}:\d{2})$/;

export class CreateEventDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  name!: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(dateTimeWithOffset, { message: 'startsAt must include a time and UTC offset' })
  startsAt!: string;

  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(dateTimeWithOffset, { message: 'endsAt must include a time and UTC offset' })
  endsAt?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsTimeZone()
  timeZone?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  venueName?: string | null;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 300)
  address?: string | null;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  city?: string | null;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  category?: string | null;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 32)
  postalCode?: string | null;

  @IsOptional()
  @Transform(trimText)
  @Matches(/^[a-z]{2}$/i)
  countryCode?: string | null;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, {})
  @MaxLength(2048)
  onlineUrl?: string | null;

  @IsOptional()
  @Transform(trimText)
  @ValidateIf((_object, value: unknown) => value !== '/3d/nibiru')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, disallow_auth: true })
  @MaxLength(2048)
  render3dUrl?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  render3dQuoteRequested?: boolean;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(2000)
  render3dQuoteBrief?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  capacity?: number | null;
}
