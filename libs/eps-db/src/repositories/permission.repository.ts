import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PermissionEntity } from '../entities/permission.entity';
import { RolePermissionEntity } from '../entities/role-permissions.entity';
import { UserRoleEntity } from '../entities/user-roles.entity';
import { UserEntity } from '../entities/user.entity';

@Injectable()
export class PermissionRepository {
  constructor(
    @InjectRepository(PermissionEntity)
    private readonly permissions: Repository<PermissionEntity>,
  ) {}

  create(code: string, name: string): Promise<PermissionEntity> {
    return this.permissions.save(this.permissions.create({ code, name }));
  }

  findByCode(code: string): Promise<PermissionEntity | null> {
    return this.permissions.findOneBy({ code });
  }

  list(): Promise<PermissionEntity[]> {
    return this.permissions.find({ order: { code: 'ASC' } });
  }

  listForUser(userId: string): Promise<PermissionEntity[]> {
    return this.forActiveUser(userId).distinct(true).orderBy('permission.code', 'ASC').getMany();
  }

  hasPermission(userId: string, code: string): Promise<boolean> {
    return this.forActiveUser(userId).andWhere('permission.code = :code', { code }).getExists();
  }

  async grantToRole(roleId: string, permissionId: string): Promise<void> {
    await this.permissions.manager
      .getRepository(RolePermissionEntity)
      .createQueryBuilder()
      .insert()
      .values({ roleId, permissionId })
      .orIgnore()
      .execute();
  }

  async removeFromRole(roleId: string, permissionId: string): Promise<void> {
    await this.permissions.manager
      .getRepository(RolePermissionEntity)
      .delete({ roleId, permissionId });
  }

  private forActiveUser(userId: string) {
    return this.permissions
      .createQueryBuilder('permission')
      .innerJoin(
        RolePermissionEntity,
        'rolePermission',
        'rolePermission.permissionId = permission.id',
      )
      .innerJoin(UserRoleEntity, 'userRole', 'userRole.roleId = rolePermission.roleId')
      .innerJoin(UserEntity, 'account', 'account.id = userRole.userId')
      .where('account.id = :userId AND account.isActive = TRUE', { userId });
  }
}
