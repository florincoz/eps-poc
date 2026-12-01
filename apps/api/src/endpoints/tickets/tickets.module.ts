import { Module } from '@nestjs/common';
import { AuthenticationModule } from '../../common/authentication/authentication.module';
import { TicketsController } from './tickets.controller';
import { TicketWalletModule } from './ticket-wallet/ticket-wallet.module';

@Module({ imports: [AuthenticationModule, TicketWalletModule], controllers: [TicketsController] })
export class TicketsModule {}
