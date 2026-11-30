import type { DataSourceOptions } from 'typeorm';
import { CustomerEventHistoryEntity } from './entities/customer-event-history.entity';
import { CustomerEventEntity } from './entities/customer-event.entity';
import { CustomerLoginHistoryEntity } from './entities/customer-login-history.entity';
import { CustomerEntity } from './entities/customer.entity';
import { EventAttendeeEntity } from './entities/event-attendee.entity';
import { EventImageEntity } from './entities/event-image.entity';
import { EventLikeEntity } from './entities/event-like.entity';
import { EventSearchDocumentEntity } from './entities/event-search-document.entity';
import { EventEntity } from './entities/event.entity';
import { MerchantEntity } from './entities/merchant.entity';
import { PermissionEntity } from './entities/permission.entity';
import { RolePermissionEntity } from './entities/role-permissions.entity';
import { RoleEntity } from './entities/role.entity';
import { UserLoginEntity } from './entities/user-login.entity';
import { UserRoleEntity } from './entities/user-roles.entity';
import { UserEntity } from './entities/user.entity';

export function getEpsDatabaseOptions() {
  const port = Number(process.env.SQL_DATABASE_PORT ?? '5432');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SQL_DATABASE_PORT must be an integer from 1 to 65535');
  }

  return {
    type: 'postgres',
    host: process.env.SQL_DATABASE_HOST ?? '127.0.0.1',
    port,
    database: process.env.SQL_DATABASE_DATABASE ?? 'eps',
    username: process.env.SQL_DATABASE_USERNAME ?? 'eps',
    password: process.env.SQL_DATABASE_PASSWORD ?? 'eps_dev',
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    synchronize: false,
    entities: [
      CustomerEventHistoryEntity,
      CustomerEventEntity,
      CustomerLoginHistoryEntity,
      CustomerEntity,
      EventAttendeeEntity,
      EventImageEntity,
      EventLikeEntity,
      EventSearchDocumentEntity,
      EventEntity,
      MerchantEntity,
      PermissionEntity,
      RolePermissionEntity,
      RoleEntity,
      UserLoginEntity,
      UserRoleEntity,
      UserEntity,
    ],
  } satisfies DataSourceOptions;
}
