import type { SessionAccountInterface } from '@eps-nibiru/common';
import { Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { AuthSessionService } from '../../common/authentication/auth-session/auth-session.service';
import { CurrentCustomer } from '../../common/authentication/current-account.decorators';
import { CustomerAuthGuard } from '../../common/authentication/customer-auth.guard';
import { StartTicketPaymentDto } from '../checkout/dtos/start-ticket-payment.dto';
import { OfferResaleTicketDto } from './dtos/offer-resale-ticket.dto';
import { TicketWalletService } from './ticket-wallet/ticket-wallet.service';

@Controller()
export class TicketsController {
  constructor(private readonly wallet: TicketWalletService, private readonly sessions: AuthSessionService) {}

  @Get('tickets')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  list(@CurrentCustomer() customer: SessionAccountInterface) {
    return this.wallet.list(customer.id);
  }

  @Post('tickets/:ticketId/resale')
  @UseGuards(CustomerAuthGuard)
  offer(
    @Param('ticketId', ParseUUIDPipe) ticketId: string, @CurrentCustomer() customer: SessionAccountInterface,
    @Body() input: OfferResaleTicketDto,
  ) {
    return this.wallet.offer(ticketId, customer.id, input.priceMinor, input.expectedFeeBasisPoints);
  }

  @Get('resale')
  @Header('Cache-Control', 'private, no-store')
  async marketplace(
    @Query('eventId', new ParseUUIDPipe({ optional: true })) eventId?: string,
    @Query('after', new ParseUUIDPipe({ optional: true })) after?: string,
    @Query('listingId', new ParseUUIDPipe({ optional: true })) listingId?: string,
    @Headers('authorization') authorization?: string,
  ) {
    const customer = authorization ? await this.sessions.authenticate(authorization) : undefined;
    return this.wallet.marketplace(eventId, after, customer?.id, listingId);
  }

  @Delete('resale/:listingId')
  @HttpCode(204)
  @UseGuards(CustomerAuthGuard)
  cancel(@Param('listingId', ParseUUIDPipe) id: string, @CurrentCustomer() customer: SessionAccountInterface) {
    return this.wallet.cancel(id, customer.id);
  }

  @Post('resale/:listingId/payment')
  @HttpCode(202)
  @UseGuards(CustomerAuthGuard)
  pay(@Param('listingId', ParseUUIDPipe) id: string, @CurrentCustomer() customer: SessionAccountInterface, @Body() input: StartTicketPaymentDto) {
    return this.wallet.pay(id, customer.id, input.requestId);
  }

  @Get('resale/:listingId/payment')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  payment(@Param('listingId', ParseUUIDPipe) id: string, @CurrentCustomer() customer: SessionAccountInterface) {
    return this.wallet.payment(id, customer.id);
  }
}
