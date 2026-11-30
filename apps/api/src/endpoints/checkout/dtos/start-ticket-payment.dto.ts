import { IsUUID } from 'class-validator';

export class StartTicketPaymentDto {
  @IsUUID('4')
  requestId!: string;
}
