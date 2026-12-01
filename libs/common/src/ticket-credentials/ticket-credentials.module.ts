import { Module } from '@nestjs/common';
import { TicketCredentialsService } from './ticket-credentials.service';

@Module({ providers: [TicketCredentialsService], exports: [TicketCredentialsService] })
export class TicketCredentialsModule {}
