import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventAttendeeEntity } from '../entities/event-attendee.entity';
import { EventEntity } from '../entities/event.entity';
import { EventAttendanceStatusEnum } from '../enums/event-attendance-status.enum';
import { lockPublishedEventAssignment } from './event-assignment.utils';

@Injectable()
export class EventAttendanceRepository {
  constructor(
    @InjectRepository(EventAttendeeEntity)
    private readonly attendance: Repository<EventAttendeeEntity>,
  ) {}

  findResponse(eventId: string, customerId: string): Promise<EventAttendeeEntity | null> {
    return this.attendance.findOneBy({ eventId, customerId });
  }

  listAttendees(eventId: string, limit = 100, offset = 0): Promise<EventAttendeeEntity[]> {
    return this.attendance.find({
      where: { eventId, status: EventAttendanceStatusEnum.Attending },
      relations: { assignment: { customer: true } },
      order: { createdAt: 'ASC', customerId: 'ASC' },
      take: limit,
      skip: offset,
    });
  }

  countAttendees(eventId: string): Promise<number> {
    return this.attendance.countBy({ eventId, status: EventAttendanceStatusEnum.Attending });
  }

  setStatus(
    eventId: string,
    customerId: string,
    status: EventAttendanceStatusEnum,
  ): Promise<boolean> {
    return this.attendance.manager.transaction(async (manager) => {
      // Capacity edits and RSVP writes lock the same event row.
      const event = await manager.getRepository(EventEntity).findOne({
        where: { id: eventId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!event || !(await lockPublishedEventAssignment(manager, eventId, customerId))) {
        return false;
      }

      const attendance = manager.getRepository(EventAttendeeEntity);
      const existing = await attendance.findOneBy({ eventId, customerId });
      if (existing?.status === status) {
        return true;
      }
      if (status === EventAttendanceStatusEnum.Attending && event.capacity !== null) {
        const attendeeCount = await attendance.countBy({ eventId, status });
        if (attendeeCount >= event.capacity) {
          throw new Error('The event is at capacity');
        }
      }

      await attendance.upsert({ eventId, customerId, status }, ['eventId', 'customerId']);
      return true;
    });
  }
}
