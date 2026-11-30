import { Check, Entity } from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('users')
@Check('ck_users_normalized_email', `"email" <> '' AND "email" = lower(btrim("email"))`)
@Check('ck_users_session_version', '"session_version" > 0')
export class UserEntity extends AccountEntity {}
