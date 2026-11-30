import { TicketInventoryModule } from '@eps-nibiru/common';
import { TicketTiersModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { TicketCheckoutService } from './ticket-checkout.service';

@Module({
  imports: [TicketTiersModule, TicketInventoryModule],
  providers: [TicketCheckoutService],
  exports: [TicketCheckoutService],
})
export class TicketCheckoutModule {}
