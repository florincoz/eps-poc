import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventLikeEntity } from '../entities/event-like.entity';
import { lockPublishedEventAssignment } from './event-assignment.utils';

@Injectable()
export class EventLikeRepository {
  constructor(
    @InjectRepository(EventLikeEntity)
    private readonly likes: Repository<EventLikeEntity>,
  ) {}

  countForEvent(eventId: string): Promise<number> {
    return this.likes.countBy({ eventId });
  }

  isLiked(eventId: string, customerId: string): Promise<boolean> {
    return this.likes.existsBy({ eventId, customerId });
  }

  like(eventId: string, customerId: string): Promise<boolean> {
    return this.likes.manager.transaction(async (manager) => {
      if (!(await lockPublishedEventAssignment(manager, eventId, customerId))) {
        return false;
      }
      await manager
        .getRepository(EventLikeEntity)
        .createQueryBuilder()
        .insert()
        .values({ eventId, customerId })
        .orIgnore()
        .execute();
      return true;
    });
  }

  async unlike(eventId: string, customerId: string): Promise<boolean> {
    const { affected } = await this.likes.delete({ eventId, customerId });
    return affected === 1;
  }
}
