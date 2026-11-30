import { Check, Entity } from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('customers')
@Check('ck_customers_normalized_email', `"email" <> '' AND "email" = lower(btrim("email"))`)
@Check('ck_customers_session_version', '"session_version" > 0')
export class CustomerEntity extends AccountEntity {}
