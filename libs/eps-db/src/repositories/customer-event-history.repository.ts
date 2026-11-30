import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CustomerEventHistoryEntity } from '../entities/customer-event-history.entity';

@Injectable()
export class CustomerEventHistoryRepository {
  constructor(
    @InjectRepository(CustomerEventHistoryEntity)
    private readonly history: Repository<CustomerEventHistoryEntity>,
  ) {}

  listForCustomer(
    customerId: string,
    limit = 100,
    offset = 0,
  ): Promise<CustomerEventHistoryEntity[]> {
    return this.history.find({
      where: { customerId },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
  }
}
