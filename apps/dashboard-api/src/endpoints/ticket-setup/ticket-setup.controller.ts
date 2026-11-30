import type { SessionAccountInterface } from '@eps-nibiru/common';
import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentMerchant } from '../../common/authentication/current-merchant.decorator';
import { MerchantAuthGuard } from '../../common/authentication/merchant-auth.guard';
import { UpdateTicketTiersDto } from './dtos/update-ticket-tiers.dto';
import { ManageTicketTiersService } from './manage-ticket-tiers/manage-ticket-tiers.service';

@Controller('events/:eventId/ticketing')
@UseGuards(MerchantAuthGuard)
export class TicketSetupController {
  constructor(private readonly tiers: ManageTicketTiersService) {}

  @Get()
  get(@Param('eventId', ParseUUIDPipe) eventId: string, @CurrentMerchant() merchant: SessionAccountInterface) {
    return this.tiers.get(eventId, merchant.id);
  }

  @Put('tiers')
  replace(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Body() input: UpdateTicketTiersDto,
  ) {
    return this.tiers.replace(eventId, merchant.id, input.tiers);
  }

  @Post('open')
  @HttpCode(200)
  open(@Param('eventId', ParseUUIDPipe) eventId: string, @CurrentMerchant() merchant: SessionAccountInterface) {
    return this.tiers.open(eventId, merchant.id);
  }
}
