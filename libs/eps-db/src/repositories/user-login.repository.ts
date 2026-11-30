import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserLoginEntity } from '../entities/user-login.entity';
import type { LoginAttemptInputInterface } from '../interfaces/login-attempt-input.interface';
import { normalizeEmail } from './normalize-email.utils';

@Injectable()
export class UserLoginRepository {
  constructor(
    @InjectRepository(UserLoginEntity)
    private readonly logins: Repository<UserLoginEntity>,
  ) {}

  async recordAttempt(userId: string | null, attempt: LoginAttemptInputInterface): Promise<void> {
    await this.logins.insert({
      userId,
      email: normalizeEmail(attempt.email),
      succeeded: attempt.succeeded,
      ipAddress: attempt.ipAddress ?? null,
    });
  }

  listForUser(userId: string, limit = 100, offset = 0): Promise<UserLoginEntity[]> {
    return this.logins.find({
      where: { userId },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: limit,
      skip: offset,
    });
  }
}
