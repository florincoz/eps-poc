import { EventRepository, EventStatusEnum, EventViewRepository } from '@eps-nibiru/eps-db';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class ModerateEventsService {
  constructor(
    private readonly events: EventRepository,
    private readonly views: EventViewRepository,
  ) {}

  async list(limit: number, offset: number, status?: EventStatusEnum) {
    return this.views.withCovers(await this.events.listForModeration(limit, offset, status));
  }

  async find(eventId: string) {
    const event = await this.events.findForModeration(eventId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return this.views.withDetails(event);
  }

  async approve(eventId: string): Promise<void> {
    if (await this.events.approveMerchantEvent(eventId)) {
      return;
    }
    if (!(await this.events.findForModeration(eventId))) {
      throw new NotFoundException('Event not found');
    }
    throw new ConflictException('Only pending merchant events can be approved');
  }

  async remove(eventId: string): Promise<void> {
    if (!(await this.events.remove(eventId))) {
      throw new NotFoundException('Event not found');
    }
  }
}
