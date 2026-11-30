import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { UserEntity } from './user.entity';
import { LoginAttemptEntity } from './login-attempt.entity';

@Entity('user_login')
@Check('ck_user_login_successful_account', 'NOT "succeeded" OR "user_id" IS NOT NULL')
@Index('idx_user_login_user_created_at', ['userId', 'createdAt'])
@Index('idx_user_login_email_created_at', ['email', 'createdAt'])
export class UserLoginEntity extends LoginAttemptEntity {
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity | null;
}
