import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CustomerEventActionEnum } from '../enums/customer-event-action.enum';
import { CustomerEntity } from './customer.entity';
import { EventEntity } from './event.entity';
import { UserEntity } from './user.entity';

@Entity('customer_events_history')
@Index('idx_customer_events_history_customer_created_at', ['customerId', 'createdAt'])
@Index('idx_customer_events_history_event_created_at', ['eventId', 'createdAt'])
export class CustomerEventHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId!: string;

  @ManyToOne(() => CustomerEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customer_id' })
  customer!: CustomerEntity;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @ManyToOne(() => EventEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'event_id' })
  event!: EventEntity;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_user_id' })
  actorUser!: UserEntity | null;

  @Column({ type: 'enum', enum: CustomerEventActionEnum, enumName: 'customer_event_action' })
  action!: CustomerEventActionEnum;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
