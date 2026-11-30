import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { CustomerEntity } from '../entities/customer.entity';
import { EventAttendeeEntity } from '../entities/event-attendee.entity';
import { EventEntity } from '../entities/event.entity';
import { EventAttendanceStatusEnum } from '../enums/event-attendance-status.enum';
import { EventStatusEnum } from '../enums/event-status.enum';
import type { EventDetailsInterface } from '../interfaces/event-details.interface';

@Injectable()
export class EventRepository {
  constructor(
    @InjectRepository(EventEntity)
    private readonly events: Repository<EventEntity>,
  ) {}

  create(details: EventDetailsInterface): Promise<EventEntity> {
    return this.events.save(this.events.create(this.eventValues(details)));
  }

  findById(id: string): Promise<EventEntity | null> {
    return this.events.findOneBy({ id });
  }

  list(limit = 100, offset = 0): Promise<EventEntity[]> {
    return this.events.find({
      order: { startsAt: 'ASC', id: 'ASC' },
      take: limit,
      skip: offset,
    });
  }

  updateDetails(id: string, details: EventDetailsInterface): Promise<boolean> {
    return this.events.manager.transaction(async (manager) => {
      const events = manager.getRepository(EventEntity);
      const event = await events.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!event) {
        return false;
      }

      if (details.capacity != null && details.capacity !== event.capacity) {
        const attendeeCount = await manager.getRepository(EventAttendeeEntity).countBy({
          eventId: id,
          status: EventAttendanceStatusEnum.Attending,
        });
        if (details.capacity < attendeeCount) {
          throw new Error('Event capacity cannot be lower than the number of attendees');
        }
      }

      await events.update({ id }, this.eventValues(details));
      return true;
    });
  }

  async setStatus(id: string, status: EventStatusEnum): Promise<boolean> {
    const { affected } = await this.events.update({ id }, { status });
    return affected === 1;
  }

  findPublishedForCustomer(customerId: string, eventId: string): Promise<EventEntity | null> {
    return this.publishedForCustomer(customerId)
      .andWhere('event.id = :eventId', { eventId })
      .getOne();
  }

  listPublishedForCustomer(customerId: string, limit = 100, offset = 0): Promise<EventEntity[]> {
    return this.publishedForCustomer(customerId)
      .orderBy('event.startsAt', 'ASC')
      .addOrderBy('event.id', 'ASC')
      .take(limit)
      .skip(offset)
      .getMany();
  }

  private publishedForCustomer(customerId: string) {
    return this.events
      .createQueryBuilder('event')
      .innerJoin(CustomerEventEntity, 'assignment', 'assignment.eventId = event.id')
      .innerJoin(CustomerEntity, 'customer', 'customer.id = assignment.customerId')
      .where('customer.id = :customerId AND customer.isActive = TRUE', { customerId })
      .andWhere('event.status = :status', { status: EventStatusEnum.Published });
  }

  private eventValues(details: EventDetailsInterface) {
    return {
      name: details.name,
      description: details.description,
      startsAt: details.startsAt,
      endsAt: details.endsAt,
      timeZone: details.timeZone,
      venueName: details.venueName,
      address: details.address,
      city: details.city,
      postalCode: details.postalCode,
      countryCode: details.countryCode?.trim().toUpperCase() ?? details.countryCode,
      onlineUrl: details.onlineUrl,
      capacity: details.capacity,
    };
  }
}
