import { Module } from '@nestjs/common';
import { MerchantAuthenticationModule } from '../../common/authentication/merchant-authentication.module';
import { ManageTicketTiersModule } from './manage-ticket-tiers/manage-ticket-tiers.module';
import { TicketSetupController } from './ticket-setup.controller';

@Module({
  imports: [MerchantAuthenticationModule, ManageTicketTiersModule],
  controllers: [TicketSetupController],
})
export class TicketSetupModule {}
