import { EventRepository, EventViewRepository } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { SearchEventsService } from '../search-events/search-events.service';

@Injectable()
export class EventCatalogService {
  constructor(
    private readonly events: EventRepository,
    private readonly views: EventViewRepository,
    private readonly search: SearchEventsService,
  ) {}

  async listPublic(search: string | undefined, limit: number, offset: number) {
    const events = search
      ? await this.search.search(search, limit, offset)
      : await this.events.listPublished(undefined, limit, offset);
    return this.views.withCovers(events);
  }

  async findPublic(eventId: string) {
    const event = await this.events.findPublishedById(eventId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return this.views.withDetails(event);
  }
}
