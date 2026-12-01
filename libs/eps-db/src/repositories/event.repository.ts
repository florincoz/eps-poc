import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, IsNull, Not, Repository, type EntityManager, type FindOptionsWhere } from 'typeorm';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { CustomerEntity } from '../entities/customer.entity';
import { EventAttendeeEntity } from '../entities/event-attendee.entity';
import { EventEntity } from '../entities/event.entity';
import { EventAttendanceStatusEnum } from '../enums/event-attendance-status.enum';
import { EventStatusEnum } from '../enums/event-status.enum';
import { EventCapacityError } from '../errors/event-capacity.error';
import type { EventDetailsInterface } from '../interfaces/event-details.interface';

@Injectable()
export class EventRepository {
  constructor(
    @InjectRepository(EventEntity)
    private readonly events: Repository<EventEntity>,
  ) {}

  create(details: EventDetailsInterface, status?: EventStatusEnum): Promise<EventEntity> {
    return this.events.save(this.events.create({ ...this.eventValues(details), status }));
  }

  createForMerchant(merchantId: string, details: EventDetailsInterface): Promise<EventEntity> {
    return this.events.save(
      this.events.create({
        ...this.eventValues(details),
        status: EventStatusEnum.Pending,
        merchantId,
      }),
    );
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

  findForMerchant(merchantId: string, id: string): Promise<EventEntity | null> {
    return this.events.createQueryBuilder('event')
      .addSelect(['event.category', 'event.render3dQuoteRequested', 'event.render3dQuoteBrief'])
      .where('event.id = :id AND event.merchantId = :merchantId', { id, merchantId })
      .getOne();
  }

  listForMerchant(merchantId: string, limit: number, offset: number): Promise<EventEntity[]> {
    return this.events.createQueryBuilder('event')
      .addSelect(['event.category', 'event.render3dQuoteRequested'])
      .where('event.merchantId = :merchantId', { merchantId })
      .orderBy('event.startsAt', 'ASC')
      .addOrderBy('event.id', 'ASC')
      .take(limit)
      .skip(offset)
      .getMany();
  }

  findForModeration(id: string): Promise<EventEntity | null> {
    return this.events
      .createQueryBuilder('event')
      .leftJoin('event.merchant', 'merchant', 'event.render3dQuoteRequested = TRUE')
      .addSelect(['event.merchantId', 'event.render3dQuoteRequested', 'event.render3dQuoteBrief', 'event.ticketInventoryId', 'event.gatesFrozenAt', 'merchant.id', 'merchant.email'])
      .where('event.id = :id', { id })
      .getOne();
  }

  listForModeration(
    limit: number,
    offset: number,
    status?: EventStatusEnum,
    quoteRequestsOnly = false,
  ): Promise<EventEntity[]> {
    const query = this.events.createQueryBuilder('event')
      .addSelect(['event.merchantId', 'event.render3dQuoteRequested']);
    if (status !== undefined) {
      query.where('event.status = :status', { status });
    }
    if (quoteRequestsOnly) {
      query.andWhere('event.render3dQuoteRequested = TRUE');
    }
    return query
      .orderBy('event.startsAt', 'ASC')
      .addOrderBy('event.id', 'ASC')
      .take(limit)
      .skip(offset)
      .getMany();
  }

  findPublishedById(id: string, transaction?: EntityManager): Promise<EventEntity | null> {
    const events = transaction?.getRepository(EventEntity) ?? this.events;
    return events.createQueryBuilder('event')
      .addSelect('event.ticketInventoryId')
      .where('event.id = :id AND event.status = :status', { id, status: EventStatusEnum.Published })
      .getOne();
  }

  findPublishedByIds(ids: string[]): Promise<EventEntity[]> {
    return this.events.findBy({ id: In(ids), status: EventStatusEnum.Published });
  }

  listPublished(search: string | undefined, limit: number, offset: number): Promise<EventEntity[]> {
    const query = this.events
      .createQueryBuilder('event')
      .where('event.status = :status', { status: EventStatusEnum.Published });
    if (search) {
      const pattern = '%' + search.replace(/[\\%_]/g, '\\$&') + '%';
      query.andWhere(
        new Brackets((match) => {
          match
            .where('event.name ILIKE :pattern')
            .orWhere('event.description ILIKE :pattern')
            .orWhere('event.venueName ILIKE :pattern')
            .orWhere('event.city ILIKE :pattern')
            .orWhere('event.address ILIKE :pattern');
        }),
        { pattern },
      );
    }
    return query
      .orderBy('event.startsAt', 'ASC')
      .addOrderBy('event.id', 'ASC')
      .take(limit)
      .skip(offset)
      .getMany();
  }

  updateDetails(
    id: string,
    details: Partial<EventDetailsInterface>,
    status?: EventStatusEnum,
  ): Promise<boolean> {
    return this.updateEvent({ id }, details, status);
  }

  updateForMerchant(
    merchantId: string,
    id: string,
    details: Partial<EventDetailsInterface>,
  ): Promise<boolean> {
    return this.updateEvent({ id, merchantId }, details, EventStatusEnum.Pending);
  }

  private updateEvent(
    where: FindOptionsWhere<EventEntity>,
    details: Partial<EventDetailsInterface>,
    status?: EventStatusEnum,
  ): Promise<boolean> {
    return this.events.manager.transaction(async (manager) => {
      const events = manager.getRepository(EventEntity);
      const event = await events.findOne({ where, select: { id: true, capacity: true, gatesFrozenAt: true }, lock: { mode: 'pessimistic_write' } });
      if (!event) {
        return false;
      }
      if (event.gatesFrozenAt) throw new ConflictException('This event has a finalized venue roster');

      if (details.capacity != null && details.capacity !== event.capacity) {
        const attendeeCount = await manager.getRepository(EventAttendeeEntity).countBy({
          eventId: event.id,
          status: EventAttendanceStatusEnum.Attending,
        });
        if (details.capacity < attendeeCount) {
          throw new EventCapacityError(
            'Event capacity cannot be lower than the number of attendees',
          );
        }
      }

      await events.update(where, { ...this.eventValues(details), status });
      return true;
    });
  }

  async setStatus(id: string, status: EventStatusEnum): Promise<boolean> {
    const { affected } = await this.events.update({ id, deletedAt: IsNull(), gatesFrozenAt: IsNull() }, { status });
    return affected === 1 || this.verifyNotFrozen({ id });
  }

  async approveMerchantEvent(id: string): Promise<boolean> {
    const { affected } = await this.events.update(
      { id, merchantId: Not(IsNull()), status: EventStatusEnum.Pending, deletedAt: IsNull() },
      { status: EventStatusEnum.Published },
    );
    return affected === 1;
  }

  async remove(id: string): Promise<boolean> {
    const { affected } = await this.events.softDelete({ id, deletedAt: IsNull(), gatesFrozenAt: IsNull() });
    return affected === 1 || this.verifyNotFrozen({ id });
  }

  async removeForMerchant(merchantId: string, id: string): Promise<boolean> {
    const { affected } = await this.events.softDelete({ id, merchantId, deletedAt: IsNull(), gatesFrozenAt: IsNull() });
    return affected === 1 || this.verifyNotFrozen({ id, merchantId });
  }

  private async verifyNotFrozen(where: FindOptionsWhere<EventEntity>): Promise<false> {
    if (await this.events.existsBy({ ...where, gatesFrozenAt: Not(IsNull()) })) {
      throw new ConflictException('This event has a finalized venue roster');
    }
    return false;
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

  private eventValues(details: Partial<EventDetailsInterface>) {
    return {
      name: details.name,
      description: details.description,
      startsAt: details.startsAt,
      endsAt: details.endsAt,
      timeZone: details.timeZone,
      venueName: details.venueName,
      address: details.address,
      city: details.city,
      category: details.category,
      postalCode: details.postalCode,
      countryCode: details.countryCode?.trim().toUpperCase() ?? details.countryCode,
      onlineUrl: details.onlineUrl,
      render3dUrl: details.render3dUrl,
      render3dQuoteRequested: details.render3dQuoteRequested,
      render3dQuoteBrief: details.render3dQuoteBrief,
      capacity: details.capacity,
    };
  }
}
