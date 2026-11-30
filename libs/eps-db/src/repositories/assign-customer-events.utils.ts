import type { EntityManager } from 'typeorm';
import { CustomerEventHistoryEntity } from '../entities/customer-event-history.entity';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { CustomerEventActionEnum } from '../enums/customer-event-action.enum';

export async function assignCustomerEvents(
  manager: EntityManager,
  customerId: string,
  eventIds: string[],
  actorUserId: string | null = null,
): Promise<void> {
  const assignments = eventIds.map((eventId) => ({ customerId, eventId }));
  await manager.getRepository(CustomerEventEntity).insert(assignments);
  await manager.getRepository(CustomerEventHistoryEntity).insert(
    assignments.map((assignment) => ({
      ...assignment,
      actorUserId,
      action: CustomerEventActionEnum.Assigned,
    })),
  );
}
