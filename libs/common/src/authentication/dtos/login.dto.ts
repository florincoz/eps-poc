import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { trimText } from '../../http/trim-text.utils';

export class LoginDto {
  @Transform(trimText)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}
