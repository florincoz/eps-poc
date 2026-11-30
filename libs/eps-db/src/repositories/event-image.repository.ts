import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventImageEntity } from '../entities/event-image.entity';
import type { EventImageInputInterface } from '../interfaces/event-image-input.interface';

@Injectable()
export class EventImageRepository {
  constructor(
    @InjectRepository(EventImageEntity)
    private readonly images: Repository<EventImageEntity>,
  ) {}

  add(eventId: string, input: EventImageInputInterface): Promise<EventImageEntity> {
    return this.images.save(
      this.images.create({
        eventId,
        url: input.url,
        altText: input.altText ?? null,
        sortOrder: input.sortOrder ?? 0,
      }),
    );
  }

  findCover(eventId: string): Promise<EventImageEntity | null> {
    return this.images.findOne({
      where: { eventId },
      order: { sortOrder: 'ASC', createdAt: 'ASC', id: 'ASC' },
    });
  }

  listForEvent(eventId: string): Promise<EventImageEntity[]> {
    return this.images.find({
      where: { eventId },
      order: { sortOrder: 'ASC', createdAt: 'ASC', id: 'ASC' },
    });
  }

  async setSortOrder(eventId: string, imageId: string, sortOrder: number): Promise<boolean> {
    const { affected } = await this.images.update({ id: imageId, eventId }, { sortOrder });
    return affected === 1;
  }

  async remove(eventId: string, imageId: string): Promise<boolean> {
    const { affected } = await this.images.delete({ id: imageId, eventId });
    return affected === 1;
  }
}
