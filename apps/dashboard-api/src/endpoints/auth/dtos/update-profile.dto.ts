import { trimText } from '@eps-nibiru/common';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class UpdateProfileDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  displayName!: string;
}
