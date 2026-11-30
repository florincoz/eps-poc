import { TicketInventoryModule } from '@eps-nibiru/common';
import { TicketTiersModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { ManageTicketTiersService } from './manage-ticket-tiers.service';

@Module({
  imports: [TicketTiersModule, TicketInventoryModule],
  providers: [ManageTicketTiersService],
  exports: [ManageTicketTiersService],
})
export class ManageTicketTiersModule {}
