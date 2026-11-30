import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { CustomerEntity } from '../entities/customer.entity';
import { EventAttendeeEntity } from '../entities/event-attendee.entity';
import { EventEntity } from '../entities/event.entity';
import { EventAttendanceStatusEnum } from '../enums/event-attendance-status.enum';
import { EventStatusEnum } from '../enums/event-status.enum';
import { EventCapacityError } from '../errors/event-capacity.error';
import { assignCustomerEvents } from './assign-customer-events.utils';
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

      await this.saveResponse(manager, event, customerId, status);
      return true;
    });
  }

  respondToPublishedEvent(
    eventId: string,
    customerId: string,
    status: EventAttendanceStatusEnum,
    transaction?: EntityManager,
  ): Promise<boolean> {
    if (transaction) {
      return this.respond(transaction, eventId, customerId, status);
    }
    return this.attendance.manager.transaction(
      (manager) => this.respond(manager, eventId, customerId, status),
    );
  }

  private async respond(
    manager: EntityManager,
    eventId: string,
    customerId: string,
    status: EventAttendanceStatusEnum,
  ): Promise<boolean> {
    // Lock the customer before the event, as customer assignments do.
    const customer = await manager.getRepository(CustomerEntity).findOne({
      where: { id: customerId, isActive: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!customer) {
      return false;
    }
    const event = await manager.getRepository(EventEntity).findOne({
      where: { id: eventId, status: EventStatusEnum.Published },
      lock: { mode: 'pessimistic_write' },
    });
    if (!event) {
      return false;
    }
    if (!(await manager.getRepository(CustomerEventEntity).existsBy({ eventId, customerId }))) {
      await assignCustomerEvents(manager, customerId, [eventId]);
    }
    await this.saveResponse(manager, event, customerId, status);
    return true;
  }

  private async saveResponse(
    manager: EntityManager,
    event: EventEntity,
    customerId: string,
    status: EventAttendanceStatusEnum,
  ): Promise<void> {
    const attendance = manager.getRepository(EventAttendeeEntity);
    const eventId = event.id;
    const existing = await attendance.findOneBy({ eventId, customerId });
    if (existing?.status === status) {
      return;
    }
    if (status === EventAttendanceStatusEnum.Attending && event.capacity !== null) {
      const attendeeCount = await attendance.countBy({ eventId, status });
      if (attendeeCount >= event.capacity) {
        throw new EventCapacityError('The event is at capacity');
      }
    }
    await attendance.upsert({ eventId, customerId, status }, ['eventId', 'customerId']);
  }
}
