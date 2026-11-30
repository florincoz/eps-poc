import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CustomerEntity } from './customer.entity';
import { LoginAttemptEntity } from './login-attempt.entity';

@Entity('customer_login_history')
@Check(
  'ck_customer_login_history_successful_account',
  'NOT "succeeded" OR "customer_id" IS NOT NULL',
)
@Index('idx_customer_login_history_customer_created_at', ['customerId', 'createdAt'])
@Index('idx_customer_login_history_email_created_at', ['email', 'createdAt'])
export class CustomerLoginHistoryEntity extends LoginAttemptEntity {
  @Column({ name: 'customer_id', type: 'uuid', nullable: true })
  customerId!: string | null;

  @ManyToOne(() => CustomerEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customer_id' })
  customer!: CustomerEntity | null;
}
