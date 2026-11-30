import { isDatabaseError } from '@eps-nibiru/common';
import {
  EventCapacityError,
  EventImageRepository,
  EventRepository,
  EventViewRepository,
} from '@eps-nibiru/eps-db';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AddEventImageDto } from '../dtos/add-event-image.dto';
import type { CreateEventDto } from '../dtos/create-event.dto';
import type { UpdateEventImageDto } from '../dtos/update-event-image.dto';
import type { UpdateEventDto } from '../dtos/update-event.dto';

@Injectable()
export class ManageEventsService {
  constructor(
    private readonly events: EventRepository,
    private readonly images: EventImageRepository,
    private readonly views: EventViewRepository,
  ) {}

  async list(merchantId: string, limit: number, offset: number) {
    return this.views.withCovers(await this.events.listForMerchant(merchantId, limit, offset));
  }

  async find(merchantId: string, eventId: string) {
    return this.views.withDetails(await this.requireEvent(merchantId, eventId));
  }

  async listAttendees(merchantId: string, eventId: string, limit: number, offset: number) {
    await this.requireEvent(merchantId, eventId);
    return this.views.listAttendees(eventId, limit, offset);
  }

  async create(merchantId: string, { startsAt, endsAt, ...details }: CreateEventDto) {
    try {
      return await this.events.createForMerchant(merchantId, {
        ...details,
        startsAt: new Date(startsAt),
        endsAt: typeof endsAt === 'string' ? new Date(endsAt) : endsAt,
      });
    } catch (error) {
      this.throwEventWriteError(error);
    }
  }

  async update(merchantId: string, eventId: string, input: UpdateEventDto): Promise<void> {
    this.requireChanges(input);
    const { startsAt, endsAt, ...details } = input;
    try {
      const updated = await this.events.updateForMerchant(merchantId, eventId, {
        ...details,
        startsAt: startsAt === undefined ? undefined : new Date(startsAt),
        endsAt: typeof endsAt === 'string' ? new Date(endsAt) : endsAt,
      });
      if (!updated) {
        throw new NotFoundException('Event not found');
      }
    } catch (error) {
      this.throwEventWriteError(error);
    }
  }

  async remove(merchantId: string, eventId: string): Promise<void> {
    if (!(await this.events.removeForMerchant(merchantId, eventId))) {
      throw new NotFoundException('Event not found');
    }
  }

  async addImage(merchantId: string, eventId: string, input: AddEventImageDto) {
    const image = await this.images.addForMerchant(merchantId, eventId, input);
    if (!image) {
      throw new NotFoundException('Event not found');
    }
    return image;
  }

  async updateImage(
    merchantId: string,
    eventId: string,
    imageId: string,
    input: UpdateEventImageDto,
  ): Promise<void> {
    this.requireChanges(input);
    if (!(await this.images.updateForMerchant(merchantId, eventId, imageId, input))) {
      throw new NotFoundException('Event image not found');
    }
  }

  async removeImage(merchantId: string, eventId: string, imageId: string): Promise<void> {
    if (!(await this.images.removeForMerchant(merchantId, eventId, imageId))) {
      throw new NotFoundException('Event image not found');
    }
  }

  private async requireEvent(merchantId: string, eventId: string) {
    const event = await this.events.findForMerchant(merchantId, eventId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  private requireChanges(input: object): void {
    if (Object.values(input).every((value) => value === undefined)) {
      throw new BadRequestException('Provide at least one field to update');
    }
  }

  private throwEventWriteError(error: unknown): never {
    if (error instanceof EventCapacityError) {
      throw new ConflictException(error.message);
    }
    if (isDatabaseError(error, '23514', 'ck_events_date_range')) {
      throw new BadRequestException('endsAt must be later than startsAt');
    }
    if (isDatabaseError(error, '23514', 'ck_events_render_3d_option')) {
      throw new BadRequestException('Choose either a 3D render link or a quote request. Include a brief only with a quote request.');
    }
    throw error;
  }
}
