import { LoginDto, trimText } from '@eps-nibiru/common';
import { PickType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class RegisterMerchantDto extends PickType(LoginDto, ['email'] as const) {
  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  displayName!: string;

  @IsString()
  @Length(12, 128)
  password!: string;
}
