import { PageQueryDto, type SessionAccountInterface } from '@eps-nibiru/common';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentMerchant } from '../../common/authentication/current-merchant.decorator';
import { MerchantAuthGuard } from '../../common/authentication/merchant-auth.guard';
import { AddEventImageDto } from './dtos/add-event-image.dto';
import { CreateEventDto } from './dtos/create-event.dto';
import { UpdateEventImageDto } from './dtos/update-event-image.dto';
import { UpdateEventDto } from './dtos/update-event.dto';
import { ManageEventsService } from './manage-events/manage-events.service';

@Controller('events')
@UseGuards(MerchantAuthGuard)
export class EventsController {
  constructor(private readonly events: ManageEventsService) {}

  @Get()
  list(@CurrentMerchant() merchant: SessionAccountInterface, @Query() page: PageQueryDto) {
    return this.events.list(merchant.id, page.limit, page.offset);
  }

  @Get(':eventId')
  find(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ) {
    return this.events.find(merchant.id, eventId);
  }

  @Post()
  create(@CurrentMerchant() merchant: SessionAccountInterface, @Body() input: CreateEventDto) {
    return this.events.create(merchant.id, input);
  }

  @Patch(':eventId')
  @HttpCode(204)
  update(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() input: UpdateEventDto,
  ) {
    return this.events.update(merchant.id, eventId, input);
  }

  @Delete(':eventId')
  @HttpCode(204)
  remove(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ) {
    return this.events.remove(merchant.id, eventId);
  }

  @Post(':eventId/images')
  addImage(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() input: AddEventImageDto,
  ) {
    return this.events.addImage(merchant.id, eventId, input);
  }

  @Patch(':eventId/images/:imageId')
  @HttpCode(204)
  updateImage(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Body() input: UpdateEventImageDto,
  ) {
    return this.events.updateImage(merchant.id, eventId, imageId, input);
  }

  @Delete(':eventId/images/:imageId')
  @HttpCode(204)
  removeImage(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.events.removeImage(merchant.id, eventId, imageId);
  }

  @Get(':eventId/attendees')
  listAttendees(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Query() page: PageQueryDto,
  ) {
    return this.events.listAttendees(merchant.id, eventId, page.limit, page.offset);
  }
}
