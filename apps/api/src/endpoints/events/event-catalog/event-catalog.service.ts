import { EventRepository, EventViewRepository } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { AnalyticsCaptureService } from '../../analytics/analytics-capture/analytics-capture.service';
import type { AnalyticsRequestInterface } from '../../analytics/interfaces/analytics-request.interface';
import type { SearchEventsDto } from '../dtos/search-events.dto';
import { SearchEventsService } from '../search-events/search-events.service';

@Injectable()
export class EventCatalogService {
  constructor(
    private readonly events: EventRepository,
    private readonly views: EventViewRepository,
    private readonly search: SearchEventsService,
    private readonly capture: AnalyticsCaptureService,
  ) {}

  async listPublic(query: SearchEventsDto, tracking: AnalyticsRequestInterface) {
    const { q, limit, offset } = query;
    if (!q) {
      return this.views.withCovers(await this.events.listPublished(undefined, limit, offset));
    }
    const ranked = await this.search.search(q, offset);
    const response = await this.views.withCovers(ranked.slice(offset, offset + limit));
    await this.capture.recordSearch(query, ranked.map(({ id }) => id), tracking);
    return response;
  }

  async findPublic(eventId: string, tracking: AnalyticsRequestInterface) {
    const event = await this.events.findPublishedById(eventId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    const { ticketInventoryId, ...details } = event;
    const response = await this.views.withDetails(details);
    await this.capture.recordDetailView(eventId, tracking);
    return ticketInventoryId ? { ...response, paidTicketsEnabled: true } : response;
  }
}
