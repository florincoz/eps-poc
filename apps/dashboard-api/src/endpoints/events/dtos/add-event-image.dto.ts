import { Transform } from 'class-transformer';
import {
  IsInt,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  IsOptional,
} from 'class-validator';
import { trimText } from '@eps-nibiru/common';

export class AddEventImageDto {
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  url!: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(300)
  altText?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  sortOrder?: number;
}
