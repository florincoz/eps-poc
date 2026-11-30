import type { SessionAccountInterface } from '@eps-nibiru/common';
import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentCustomer } from '../../common/authentication/current-account.decorators';
import { CustomerAuthGuard } from '../../common/authentication/customer-auth.guard';
import { CustomerTicketPaymentService } from './customer-ticket-payment/customer-ticket-payment.service';
import { ReserveTicketHoldDto } from './dtos/reserve-ticket-hold.dto';
import { StartTicketPaymentDto } from './dtos/start-ticket-payment.dto';
import { TicketCheckoutService } from './ticket-checkout/ticket-checkout.service';

@Controller('events/:eventId')
export class CheckoutController {
  constructor(
    private readonly checkout: TicketCheckoutService,
    private readonly payments: CustomerTicketPaymentService,
  ) {}

  @Get('ticket-tiers')
  @Header('Cache-Control', 'no-store')
  listTiers(@Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.checkout.listTiers(eventId);
  }

  @Get('ticket-hold-window')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  holdWindow(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
  ) {
    return this.checkout.holdWindow(eventId, customer.id);
  }

  @Put('ticket-holds/:holdId')
  @UseGuards(CustomerAuthGuard)
  reserve(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('holdId', new ParseUUIDPipe({ version: '4' })) holdId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
    @Body() input: ReserveTicketHoldDto,
  ) {
    return this.checkout.reserve(eventId, customer.id, holdId, input);
  }

  @Get('ticket-holds/:holdId')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  get(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('holdId', new ParseUUIDPipe({ version: '4' })) holdId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
  ) {
    return this.checkout.get(eventId, customer.id, holdId);
  }

  @Post('ticket-holds/:holdId/payment')
  @HttpCode(202)
  @UseGuards(CustomerAuthGuard)
  startPayment(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('holdId', new ParseUUIDPipe({ version: '4' })) holdId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
    @Body() input: StartTicketPaymentDto,
  ) {
    return this.payments.start(eventId, customer.id, holdId, input.requestId);
  }

  @Get('ticket-holds/:holdId/payment')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  payment(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('holdId', new ParseUUIDPipe({ version: '4' })) holdId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
  ) {
    return this.payments.find(eventId, customer.id, holdId);
  }

  @Delete('ticket-holds/:holdId')
  @UseGuards(CustomerAuthGuard)
  cancel(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('holdId', new ParseUUIDPipe({ version: '4' })) holdId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
  ) {
    return this.checkout.cancel(eventId, customer.id, holdId);
  }
}
