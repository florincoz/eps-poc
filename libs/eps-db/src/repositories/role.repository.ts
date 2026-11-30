import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoleEntity } from '../entities/role.entity';
import { UserRoleEntity } from '../entities/user-roles.entity';

@Injectable()
export class RoleRepository {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly roles: Repository<RoleEntity>,
  ) {}

  create(code: string, name: string): Promise<RoleEntity> {
    return this.roles.save(this.roles.create({ code, name }));
  }

  findByCode(code: string): Promise<RoleEntity | null> {
    return this.roles.findOneBy({ code });
  }

  list(): Promise<RoleEntity[]> {
    return this.roles.find({ order: { code: 'ASC' } });
  }

  listForUser(userId: string): Promise<RoleEntity[]> {
    return this.roles
      .createQueryBuilder('role')
      .innerJoin(UserRoleEntity, 'userRole', 'userRole.roleId = role.id')
      .where('userRole.userId = :userId', { userId })
      .orderBy('role.code', 'ASC')
      .getMany();
  }

  async assignToUser(userId: string, roleId: string): Promise<void> {
    await this.roles.manager
      .getRepository(UserRoleEntity)
      .createQueryBuilder()
      .insert()
      .values({ userId, roleId })
      .orIgnore()
      .execute();
  }

  async removeFromUser(userId: string, roleId: string): Promise<void> {
    await this.roles.manager.getRepository(UserRoleEntity).delete({ userId, roleId });
  }
}
