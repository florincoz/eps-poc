import { trimText } from '@eps-nibiru/common';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { supportedCurrencyCodes } from '../currency-codes';

export class RecordTicketPaymentDto {
  @IsUUID()
  eventId!: string;

  @Matches(/^[a-z0-9][a-z0-9._-]{0,49}$/)
  source!: string;

  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  externalPaymentId!: string;

  @IsIn(supportedCurrencyCodes, { message: 'currency must be a supported three-letter currency code' })
  currency!: string;

  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  ticketCount!: number;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountMinor!: number;

  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  paidAt!: string;
}
