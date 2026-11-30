import { Transform } from 'class-transformer';
import { IsEmail, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { trimText } from '@eps-nibiru/common';

export class RegisterDto {
  @Transform(trimText)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  displayName!: string;

  @IsString()
  @Length(12, 128)
  password!: string;

  @IsUUID()
  eventId!: string;
}
