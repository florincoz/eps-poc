import { trimText } from '@eps-nibiru/common';
import { Transform } from 'class-transformer';
import { IsDateString, IsInt, IsString, Length, Matches, Max, Min } from 'class-validator';

export class RecordTicketRefundDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 200)
  externalRefundId!: string;

  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  refundedTickets!: number;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountMinor!: number;

  @IsDateString({ strict: true, strictSeparator: true })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  refundedAt!: string;
}
