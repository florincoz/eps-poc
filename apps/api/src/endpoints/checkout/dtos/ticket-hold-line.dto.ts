import { IsInt, IsUUID, Max, Min } from 'class-validator';

export class TicketHoldLineDto {
  @IsUUID()
  tierId!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  quantity!: number;
}
