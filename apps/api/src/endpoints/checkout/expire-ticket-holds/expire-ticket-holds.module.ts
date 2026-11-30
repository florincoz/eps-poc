import { TicketInventoryModule } from '@eps-nibiru/common';
import { TicketTiersModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { ExpireTicketHoldsService } from './expire-ticket-holds.service';

@Module({
  imports: [TicketTiersModule, TicketInventoryModule],
  providers: [ExpireTicketHoldsService],
})
export class ExpireTicketHoldsModule {}
