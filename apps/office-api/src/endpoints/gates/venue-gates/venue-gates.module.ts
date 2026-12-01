import { TicketCredentialsModule } from '@eps-nibiru/common';
import { EventGatesDataModule } from '@eps-nibiru/eps-db';
import { Module } from '@nestjs/common';
import { VenueGatesService } from './venue-gates.service';

@Module({ imports: [EventGatesDataModule, TicketCredentialsModule], providers: [VenueGatesService], exports: [VenueGatesService] })
export class VenueGatesModule {}
