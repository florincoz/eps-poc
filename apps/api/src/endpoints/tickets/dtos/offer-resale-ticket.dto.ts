import { IsInt, Max, Min, ValidateIf } from 'class-validator';

export class OfferResaleTicketDto {
  @IsInt()
  @Min(1)
  @Max(3_000_000_000)
  priceMinor!: number;

  @ValidateIf((_input, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(10_000)
  expectedFeeBasisPoints?: number;
}
