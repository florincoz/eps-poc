import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CustomerEventHistoryEntity } from '../entities/customer-event-history.entity';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { CustomerEntity } from '../entities/customer.entity';
import { CustomerEventActionEnum } from '../enums/customer-event-action.enum';
import type { CreateCustomerInputInterface } from '../interfaces/create-customer-input.interface';
import { normalizeEmail } from './normalize-email.utils';

@Injectable()
export class CustomerRepository {
  constructor(
    @InjectRepository(CustomerEntity)
    private readonly customers: Repository<CustomerEntity>,
  ) {}

  async create(input: CreateCustomerInputInterface): Promise<CustomerEntity> {
    const eventIds = [...new Set(input.eventIds)];
    if (eventIds.length === 0) {
      throw new Error('A customer must have at least one event');
    }

    return this.customers.manager.transaction(async (manager) => {
      const customers = manager.getRepository(CustomerEntity);
      const customer = await customers.save({
        email: normalizeEmail(input.email),
        displayName: input.displayName,
        passwordHash: input.passwordHash,
      });
      await this.assignEvents(manager, customer.id, eventIds, input.actorUserId ?? null);
      return customers.findOneByOrFail({ id: customer.id });
    });
  }

  findById(id: string): Promise<CustomerEntity | null> {
    return this.customers.findOneBy({ id });
  }

  findActiveById(id: string): Promise<CustomerEntity | null> {
    return this.customers.findOneBy({ id, isActive: true });
  }

  findForLogin(email: string): Promise<CustomerEntity | null> {
    return this.customers
      .createQueryBuilder('customer')
      .addSelect('customer.passwordHash')
      .where('customer.email = :email AND customer.isActive = TRUE', {
        email: normalizeEmail(email),
      })
      .getOne();
  }

  listForEvent(eventId: string, limit = 100, offset = 0): Promise<CustomerEntity[]> {
    return this.customers
      .createQueryBuilder('customer')
      .innerJoin(CustomerEventEntity, 'assignment', 'assignment.customerId = customer.id')
      .where('assignment.eventId = :eventId', { eventId })
      .orderBy('customer.createdAt', 'ASC')
      .addOrderBy('customer.id', 'ASC')
      .take(limit)
      .skip(offset)
      .getMany();
  }

  async setPassword(id: string, passwordHash: string): Promise<boolean> {
    const { affected } = await this.customers.update(
      { id },
      {
        passwordHash,
        sessionVersion: () => '"session_version" + 1',
      },
    );
    return affected === 1;
  }

  async setActive(id: string, isActive: boolean): Promise<boolean> {
    const { affected } = await this.customers.update(
      { id, isActive: !isActive },
      {
        isActive,
        sessionVersion: () => '"session_version" + 1',
      },
    );
    return affected === 1;
  }

  async revokeSessions(id: string): Promise<boolean> {
    const { affected } = await this.customers.increment({ id }, 'sessionVersion', 1);
    return affected === 1;
  }

  assignEvent(
    customerId: string,
    eventId: string,
    actorUserId: string | null = null,
  ): Promise<boolean> {
    return this.customers.manager.transaction(async (manager) => {
      if (!(await this.lockCustomer(manager, customerId))) {
        return false;
      }

      const assignments = manager.getRepository(CustomerEventEntity);
      if (await assignments.existsBy({ customerId, eventId })) {
        return false;
      }

      await this.assignEvents(manager, customerId, [eventId], actorUserId);
      return true;
    });
  }

  removeEvent(
    customerId: string,
    eventId: string,
    actorUserId: string | null = null,
  ): Promise<boolean> {
    return this.customers.manager.transaction(async (manager) => {
      if (!(await this.lockCustomer(manager, customerId))) {
        return false;
      }

      const assignments = manager.getRepository(CustomerEventEntity);
      if (!(await assignments.existsBy({ customerId, eventId }))) {
        return false;
      }
      if ((await assignments.countBy({ customerId })) <= 1) {
        throw new Error('A customer must have at least one event');
      }

      await assignments.delete({ customerId, eventId });
      await manager.getRepository(CustomerEventHistoryEntity).insert({
        customerId,
        eventId,
        actorUserId,
        action: CustomerEventActionEnum.Removed,
      });
      return true;
    });
  }

  private lockCustomer(manager: EntityManager, customerId: string): Promise<CustomerEntity | null> {
    // Serialize assignments and removals for this customer.
    return manager.getRepository(CustomerEntity).findOne({
      where: { id: customerId },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async assignEvents(
    manager: EntityManager,
    customerId: string,
    eventIds: string[],
    actorUserId: string | null,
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
}
