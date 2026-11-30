import { EventRepository, EventViewRepository } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class EventCatalogService {
  constructor(
    private readonly events: EventRepository,
    private readonly views: EventViewRepository,
  ) {}

  async listPublic(search: string | undefined, limit: number, offset: number) {
    return this.views.withCovers(await this.events.listPublished(search, limit, offset));
  }

  async findPublic(eventId: string) {
    const event = await this.events.findPublishedById(eventId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return this.views.withDetails(event);
  }
}
