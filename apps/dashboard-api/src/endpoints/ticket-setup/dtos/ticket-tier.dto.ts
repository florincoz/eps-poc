import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsString, Length, Matches, Max, Min } from 'class-validator';

const currencies = Intl.supportedValuesOf('currency');
const timeWithOffset = /T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

export class TicketTierDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 120)
  name!: string;

  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  capacity!: number;

  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  priceMinor!: number;

  @IsIn(currencies)
  currency!: string;

  @IsISO8601({ strict: true })
  @Matches(timeWithOffset)
  saleStartsAt!: string;

  @IsISO8601({ strict: true })
  @Matches(timeWithOffset)
  saleEndsAt!: string;
}
