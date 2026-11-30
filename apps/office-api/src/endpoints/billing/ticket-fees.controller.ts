import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { SetTicketFeeDto } from './dtos/set-ticket-fee.dto';
import { TicketFeesService } from './ticket-fees/ticket-fees.service';

@Controller('billing')
export class TicketFeesController {
  constructor(private readonly fees: TicketFeesService) {}

  @Get('organizers/:merchantId/fee')
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('billing.fees.manage')
  organizer(@Param('merchantId', ParseUUIDPipe) id: string) {
    return this.fees.get({ type: 'organizer', id });
  }

  @Put('organizers/:merchantId/fee')
  @RequireOfficePermission('billing.fees.manage')
  setOrganizer(
    @Param('merchantId', ParseUUIDPipe) id: string,
    @Body() fee: SetTicketFeeDto,
  ) {
    return this.fees.set({ type: 'organizer', id }, fee);
  }

  @Delete('organizers/:merchantId/fee')
  @RequireOfficePermission('billing.fees.manage')
  clearOrganizer(@Param('merchantId', ParseUUIDPipe) id: string) {
    return this.fees.set({ type: 'organizer', id }, null);
  }

  @Get('events/:eventId/fee')
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('billing.fees.manage')
  event(@Param('eventId', ParseUUIDPipe) id: string) {
    return this.fees.get({ type: 'event', id });
  }

  @Put('events/:eventId/fee')
  @RequireOfficePermission('billing.fees.manage')
  setEvent(@Param('eventId', ParseUUIDPipe) id: string, @Body() fee: SetTicketFeeDto) {
    return this.fees.set({ type: 'event', id }, fee);
  }

  @Delete('events/:eventId/fee')
  @RequireOfficePermission('billing.fees.manage')
  clearEvent(@Param('eventId', ParseUUIDPipe) id: string) {
    return this.fees.set({ type: 'event', id }, null);
  }
}
