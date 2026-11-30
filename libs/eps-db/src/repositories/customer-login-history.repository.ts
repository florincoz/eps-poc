import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CustomerLoginHistoryEntity } from '../entities/customer-login-history.entity';
import type { LoginAttemptInputInterface } from '../interfaces/login-attempt-input.interface';
import { normalizeEmail } from './normalize-email.utils';

@Injectable()
export class CustomerLoginHistoryRepository {
  constructor(
    @InjectRepository(CustomerLoginHistoryEntity)
    private readonly logins: Repository<CustomerLoginHistoryEntity>,
  ) {}

  async recordAttempt(
    customerId: string | null,
    attempt: LoginAttemptInputInterface,
  ): Promise<void> {
    await this.logins.insert({
      customerId,
      email: normalizeEmail(attempt.email),
      succeeded: attempt.succeeded,
      ipAddress: attempt.ipAddress ?? null,
    });
  }

  listForCustomer(
    customerId: string,
    limit = 100,
    offset = 0,
  ): Promise<CustomerLoginHistoryEntity[]> {
    return this.logins.find({
      where: { customerId },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
  }
}
