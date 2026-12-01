import { Module } from '@nestjs/common';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { GatesController } from './gates.controller';
import { VenueGatesModule } from './venue-gates/venue-gates.module';

@Module({ imports: [OfficeAuthenticationModule, VenueGatesModule], controllers: [GatesController] })
export class GatesModule {}
