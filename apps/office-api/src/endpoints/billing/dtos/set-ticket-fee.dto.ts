import { IsIn, IsInt, Max, Min } from 'class-validator';
import { supportedCurrencyCodes } from '../currency-codes';

export class SetTicketFeeDto {
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  perTicketMinor!: number;

  @IsIn(supportedCurrencyCodes, { message: 'currency must be a supported three-letter currency code' })
  currency!: string;
}
