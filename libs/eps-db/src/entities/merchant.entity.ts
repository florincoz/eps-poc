import { Check, Entity } from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('merchants')
@Check('ck_merchants_normalized_email', `"email" <> '' AND "email" = lower(btrim("email"))`)
@Check('ck_merchants_session_version', '"session_version" > 0')
export class MerchantEntity extends AccountEntity {}
