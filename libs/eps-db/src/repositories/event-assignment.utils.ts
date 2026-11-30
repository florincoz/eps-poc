import type { EntityManager } from 'typeorm';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { EventStatusEnum } from '../enums/event-status.enum';

export async function lockPublishedEventAssignment(
  manager: EntityManager,
  eventId: string,
  customerId: string,
): Promise<boolean> {
  const assignment = await manager
    .getRepository(CustomerEventEntity)
    .createQueryBuilder('assignment')
    .innerJoin('assignment.customer', 'customer')
    .innerJoin('assignment.event', 'event')
    .where('assignment.customerId = :customerId AND assignment.eventId = :eventId', {
      customerId,
      eventId,
    })
    .andWhere('customer.isActive = TRUE AND event.status = :status', {
      status: EventStatusEnum.Published,
    })
    .setLock('for_key_share', undefined, ['assignment'])
    .getOne();
  return assignment !== null;
}
