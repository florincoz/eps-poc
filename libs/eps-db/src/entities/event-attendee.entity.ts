import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EventAttendanceStatusEnum } from '../enums/event-attendance-status.enum';
import { CustomerEventEntity } from './customer-event.entity';

@Entity('event_attendees')
@Index('idx_event_attendees_event_status', ['eventId', 'status'])
@Index('idx_event_attendees_customer_event', ['customerId', 'eventId'])
export class EventAttendeeEntity {
  @PrimaryColumn({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @PrimaryColumn({ name: 'customer_id', type: 'uuid' })
  customerId!: string;

  @ManyToOne(() => CustomerEventEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn([
    { name: 'customer_id', referencedColumnName: 'customerId' },
    { name: 'event_id', referencedColumnName: 'eventId' },
  ])
  assignment!: CustomerEventEntity;

  @Column({ type: 'enum', enum: EventAttendanceStatusEnum, enumName: 'event_attendance_status' })
  status!: EventAttendanceStatusEnum;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
