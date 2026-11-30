import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventImageEntity } from '../entities/event-image.entity';
import { EventEntity } from '../entities/event.entity';
import { EventStatusEnum } from '../enums/event-status.enum';
import type { EventImageInputInterface } from '../interfaces/event-image-input.interface';

@Injectable()
export class EventImageRepository {
  constructor(
    @InjectRepository(EventImageEntity)
    private readonly images: Repository<EventImageEntity>,
  ) {}

  add(eventId: string, input: EventImageInputInterface): Promise<EventImageEntity> {
    return this.saveImage(this.images, eventId, input);
  }

  addForMerchant(
    merchantId: string,
    eventId: string,
    input: EventImageInputInterface,
  ): Promise<EventImageEntity | null> {
    return this.withMerchantEvent(merchantId, eventId, (images) =>
      this.saveImage(images, eventId, input),
    );
  }

  findCover(eventId: string): Promise<EventImageEntity | null> {
    return this.images.findOne({
      where: { eventId },
      order: { sortOrder: 'ASC', createdAt: 'ASC', id: 'ASC' },
    });
  }

  findCovers(eventIds: string[]): Promise<EventImageEntity[]> {
    if (eventIds.length === 0) {
      return Promise.resolve([]);
    }
    return this.images
      .createQueryBuilder('image')
      .distinctOn(['image.eventId'])
      .where('image.eventId IN (:...eventIds)', { eventIds })
      .orderBy('image.eventId', 'ASC')
      .addOrderBy('image.sortOrder', 'ASC')
      .addOrderBy('image.createdAt', 'ASC')
      .addOrderBy('image.id', 'ASC')
      .getMany();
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

  async update(
    eventId: string,
    imageId: string,
    input: Partial<EventImageInputInterface>,
  ): Promise<boolean> {
    return this.updateImage(this.images, eventId, imageId, input);
  }

  async updateForMerchant(
    merchantId: string,
    eventId: string,
    imageId: string,
    input: Partial<EventImageInputInterface>,
  ): Promise<boolean> {
    return (
      (await this.withMerchantEvent(merchantId, eventId, (images) =>
        this.updateImage(images, eventId, imageId, input),
      )) ?? false
    );
  }

  async remove(eventId: string, imageId: string): Promise<boolean> {
    const { affected } = await this.images.delete({ id: imageId, eventId });
    return affected === 1;
  }

  async removeForMerchant(merchantId: string, eventId: string, imageId: string): Promise<boolean> {
    return (
      (await this.withMerchantEvent(merchantId, eventId, async (images) => {
        const { affected } = await images.delete({ id: imageId, eventId });
        return affected === 1;
      })) ?? false
    );
  }

  private withMerchantEvent<T extends EventImageEntity | boolean>(
    merchantId: string,
    eventId: string,
    write: (images: Repository<EventImageEntity>) => Promise<T>,
  ): Promise<T | null> {
    return this.images.manager.transaction(async (manager) => {
      const events = manager.getRepository(EventEntity);
      const event = await events.findOne({
        where: { id: eventId, merchantId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!event) {
        return null;
      }
      const result = await write(manager.getRepository(EventImageEntity));
      if (result) {
        await events.update({ id: eventId, merchantId }, { status: EventStatusEnum.Pending });
      }
      return result;
    });
  }

  private saveImage(
    images: Repository<EventImageEntity>,
    eventId: string,
    input: EventImageInputInterface,
  ): Promise<EventImageEntity> {
    return images.save(
      images.create({
        eventId,
        url: input.url,
        altText: input.altText ?? null,
        sortOrder: input.sortOrder ?? 0,
      }),
    );
  }

  private async updateImage(
    images: Repository<EventImageEntity>,
    eventId: string,
    imageId: string,
    input: Partial<EventImageInputInterface>,
  ): Promise<boolean> {
    const { affected } = await images.update(
      { id: imageId, eventId },
      {
        url: input.url,
        altText: input.altText,
        sortOrder: input.sortOrder,
      },
    );
    return affected === 1;
  }
}
