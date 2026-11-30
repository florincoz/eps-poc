import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsObject, ValidateNested } from 'class-validator';
import { TicketTierDto } from './ticket-tier.dto';

export class UpdateTicketTiersDto {
  @IsArray()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TicketTierDto)
  tiers!: TicketTierDto[];
}
