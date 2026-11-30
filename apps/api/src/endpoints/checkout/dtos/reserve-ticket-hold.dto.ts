import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsObject, ValidateNested } from 'class-validator';
import { TicketHoldLineDto } from './ticket-hold-line.dto';

export class ReserveTicketHoldDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TicketHoldLineDto)
  items!: TicketHoldLineDto[];
}
