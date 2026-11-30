import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { ListEventsDto } from './dtos/list-events.dto';
import { ModerateEventsService } from './moderate-events/moderate-events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly events: ModerateEventsService) {}

  @Get()
  @RequireOfficePermission('events.read')
  list(@Query() query: ListEventsDto) {
    return this.events.list(query.limit, query.offset, query.status, query.quoteRequests === 'true');
  }

  @Get(':eventId')
  @RequireOfficePermission('events.read')
  find(@Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.events.find(eventId);
  }

  @Post(':eventId/approve')
  @HttpCode(204)
  @RequireOfficePermission('events.approve')
  approve(@Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.events.approve(eventId);
  }

  @Delete(':eventId')
  @HttpCode(204)
  @RequireOfficePermission('events.remove')
  remove(@Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.events.remove(eventId);
  }
}
