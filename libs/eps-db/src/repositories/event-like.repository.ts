import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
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

  like(eventId: string, customerId: string, transaction?: EntityManager): Promise<boolean> {
    if (transaction) {
      return this.saveLike(transaction, eventId, customerId);
    }
    return this.likes.manager.transaction((manager) => this.saveLike(manager, eventId, customerId));
  }

  private async saveLike(manager: EntityManager, eventId: string, customerId: string): Promise<boolean> {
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
  }

  async unlike(eventId: string, customerId: string, transaction?: EntityManager): Promise<boolean> {
    const likes = transaction?.getRepository(EventLikeEntity) ?? this.likes;
    const { affected } = await likes.delete({ eventId, customerId });
    return affected === 1;
  }
}
