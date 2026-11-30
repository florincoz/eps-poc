import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trimText } from '@eps-nibiru/common';

export class UpdateProfileDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  displayName!: string;
}
