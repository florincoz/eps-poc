import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRoleEntity } from '../entities/user-roles.entity';
import { UserEntity } from '../entities/user.entity';
import type { CreateAccountInputInterface } from '../interfaces/create-account-input.interface';
import { normalizeEmail } from './normalize-email.utils';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  create(input: CreateAccountInputInterface, roleId?: string): Promise<UserEntity> {
    return this.users.manager.transaction(async (manager) => {
      const users = manager.getRepository(UserEntity);
      const user = await users.save({
        email: normalizeEmail(input.email),
        displayName: input.displayName,
        passwordHash: input.passwordHash,
      });
      if (roleId) {
        await manager.getRepository(UserRoleEntity).insert({ userId: user.id, roleId });
      }
      return users.findOneByOrFail({ id: user.id });
    });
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

  async revokeSessions(id: string, sessionVersion?: number): Promise<boolean> {
    const { affected } = await this.users.increment(
      sessionVersion === undefined ? { id } : { id, sessionVersion, isActive: true },
      'sessionVersion',
      1,
    );
    return affected === 1;
  }
}
