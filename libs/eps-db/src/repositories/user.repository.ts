import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../entities/user.entity';
import type { CreateAccountInputInterface } from '../interfaces/create-account-input.interface';
import { normalizeEmail } from './normalize-email.utils';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async create(input: CreateAccountInputInterface): Promise<UserEntity> {
    const user = await this.users.save({
      email: normalizeEmail(input.email),
      displayName: input.displayName,
      passwordHash: input.passwordHash,
    });
    return this.users.findOneByOrFail({ id: user.id });
  }

  findById(id: string): Promise<UserEntity | null> {
    return this.users.findOneBy({ id });
  }

  findActiveById(id: string): Promise<UserEntity | null> {
    return this.users.findOneBy({ id, isActive: true });
  }

  findForLogin(email: string): Promise<UserEntity | null> {
    return this.users
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.email = :email AND account.isActive = TRUE', { email: normalizeEmail(email) })
      .getOne();
  }

  list(limit = 100, offset = 0): Promise<UserEntity[]> {
    return this.users.find({
      order: { createdAt: 'ASC', id: 'ASC' },
      take: limit,
      skip: offset,
    });
  }

  async setPassword(id: string, passwordHash: string): Promise<boolean> {
    const { affected } = await this.users.update(
      { id },
      {
        passwordHash,
        sessionVersion: () => '"session_version" + 1',
      },
    );
    return affected === 1;
  }

  async setActive(id: string, isActive: boolean): Promise<boolean> {
    const { affected } = await this.users.update(
      { id, isActive: !isActive },
      {
        isActive,
        sessionVersion: () => '"session_version" + 1',
      },
    );
    return affected === 1;
  }

  async revokeSessions(id: string): Promise<boolean> {
    const { affected } = await this.users.increment({ id }, 'sessionVersion', 1);
    return affected === 1;
  }
}
