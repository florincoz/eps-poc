import { Module } from '@nestjs/common';
import { TicketInventoryService } from './ticket-inventory.service';

@Module({ providers: [TicketInventoryService], exports: [TicketInventoryService] })
export class TicketInventoryModule {}
