import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CustomerEventHistoryEntity } from '../entities/customer-event-history.entity';
import { CustomerEventEntity } from '../entities/customer-event.entity';
import { CustomerEntity } from '../entities/customer.entity';
import { EventEntity } from '../entities/event.entity';
import { CustomerEventActionEnum } from '../enums/customer-event-action.enum';
import { EventStatusEnum } from '../enums/event-status.enum';
import type { CreateAccountInputInterface } from '../interfaces/create-account-input.interface';
import type { CreateCustomerInputInterface } from '../interfaces/create-customer-input.interface';
import { assignCustomerEvents } from './assign-customer-events.utils';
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

    return this.customers.manager.transaction((manager) =>
      this.saveCustomer(manager, input, eventIds, input.actorUserId),
    );
  }

  createForPublishedEvent(
    input: CreateAccountInputInterface,
    eventId: string,
  ): Promise<CustomerEntity | null> {
    return this.customers.manager.transaction(async (manager) => {
      const event = await manager.getRepository(EventEntity).findOne({
        where: { id: eventId, status: EventStatusEnum.Published },
        lock: { mode: 'pessimistic_read' },
      });
      return event ? this.saveCustomer(manager, input, [event.id]) : null;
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

  findForPasswordChange(id: string, sessionVersion: number): Promise<CustomerEntity | null> {
    return this.customers
      .createQueryBuilder('customer')
      .addSelect('customer.passwordHash')
      .where(
        'customer.id = :id AND customer.isActive = TRUE AND customer.sessionVersion = :sessionVersion',
        { id, sessionVersion },
      )
      .getOne();
  }

  async updateDisplayName(
    id: string,
    sessionVersion: number,
    displayName: string,
  ): Promise<boolean> {
    const { affected } = await this.customers.update(
      { id, sessionVersion, isActive: true },
      { displayName },
    );
    return affected === 1;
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

  async setPassword(id: string, passwordHash: string, sessionVersion?: number): Promise<boolean> {
    const { affected } = await this.customers.update(
      sessionVersion === undefined ? { id } : { id, sessionVersion, isActive: true },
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

  async revokeSessions(id: string, sessionVersion?: number): Promise<boolean> {
    const { affected } = await this.customers.increment(
      sessionVersion === undefined ? { id } : { id, sessionVersion, isActive: true },
      'sessionVersion',
      1,
    );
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

      await assignCustomerEvents(manager, customerId, [eventId], actorUserId);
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

  private async saveCustomer(
    manager: EntityManager,
    input: CreateAccountInputInterface,
    eventIds: string[],
    actorUserId?: string | null,
  ): Promise<CustomerEntity> {
    const customers = manager.getRepository(CustomerEntity);
    const customer = await customers.save({
      email: normalizeEmail(input.email),
      displayName: input.displayName,
      passwordHash: input.passwordHash,
    });
    await assignCustomerEvents(manager, customer.id, eventIds, actorUserId);
    return customers.findOneByOrFail({ id: customer.id });
  }
}
