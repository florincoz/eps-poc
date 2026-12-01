import { Body, Controller, Header, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { ProvisionVenueDto } from './dtos/provision-venue.dto';
import { SyncGateScansDto } from './dtos/sync-gate-scans.dto';
import { VenueGatesService } from './venue-gates/venue-gates.service';

@Controller('gates/:eventId')
export class GatesController {
  constructor(private readonly gates: VenueGatesService) {}

  @Post('package')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('gates.manage')
  provision(@Param('eventId', ParseUUIDPipe) eventId: string, @Body() input: ProvisionVenueDto) {
    return this.gates.provision(eventId.toLowerCase(), input);
  }

  @Post('scans')
  @HttpCode(200)
  @RequireOfficePermission('gates.manage')
  sync(@Param('eventId', ParseUUIDPipe) eventId: string, @Body() input: SyncGateScansDto) {
    return this.gates.sync(eventId.toLowerCase(), input);
  }
}
