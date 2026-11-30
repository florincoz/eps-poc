import type { SessionAccountInterface } from '@eps-nibiru/common';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentCustomer } from '../../common/authentication/current-account.decorators';
import { CustomerAuthGuard } from '../../common/authentication/customer-auth.guard';
import { AnalyticsRequest } from '../analytics/analytics-request.decorator';
import type { AnalyticsRequestInterface } from '../analytics/interfaces/analytics-request.interface';
import { SearchEventsDto } from './dtos/search-events.dto';
import { UpdateAttendanceDto } from './dtos/update-attendance.dto';
import { EventCatalogService } from './event-catalog/event-catalog.service';
import { EventParticipationService } from './event-participation/event-participation.service';

@Controller('events')
export class EventsController {
  constructor(
    private readonly catalog: EventCatalogService,
    private readonly participation: EventParticipationService,
  ) {}

  @Get()
  @UseGuards(ThrottlerGuard)
  list(@Query() query: SearchEventsDto, @AnalyticsRequest() tracking: AnalyticsRequestInterface) {
    return this.catalog.listPublic(query, tracking);
  }

  @Get(':eventId')
  find(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @AnalyticsRequest() tracking: AnalyticsRequestInterface,
  ) {
    return this.catalog.findPublic(eventId, tracking);
  }

  @Get(':eventId/attendance')
  @UseGuards(CustomerAuthGuard)
  findAttendance(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
  ) {
    return this.participation.findAttendance(eventId, customer.id);
  }

  @Put(':eventId/attendance')
  @UseGuards(CustomerAuthGuard)
  updateAttendance(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
    @Body() input: UpdateAttendanceDto,
    @AnalyticsRequest() tracking: AnalyticsRequestInterface,
  ) {
    return this.participation.updateAttendance(eventId, customer.id, input.status, tracking);
  }

  @Put(':eventId/like')
  @HttpCode(204)
  @UseGuards(CustomerAuthGuard)
  like(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
    @AnalyticsRequest() tracking: AnalyticsRequestInterface,
  ) {
    return this.participation.like(eventId, customer.id, tracking);
  }

  @Delete(':eventId/like')
  @HttpCode(204)
  @UseGuards(CustomerAuthGuard)
  unlike(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentCustomer() customer: SessionAccountInterface,
    @AnalyticsRequest() tracking: AnalyticsRequestInterface,
  ) {
    return this.participation.unlike(eventId, customer.id, tracking);
  }
}
