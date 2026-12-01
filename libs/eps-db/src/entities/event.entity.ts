import {
  Check,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EventStatusEnum } from '../enums/event-status.enum';
import { MerchantEntity } from './merchant.entity';

@Entity('events')
@Check('ck_events_date_range', '"ends_at" IS NULL OR "ends_at" > "starts_at"')
@Check('ck_events_capacity', '"capacity" IS NULL OR "capacity" > 0')
@Check(
  'ck_events_render_3d_option',
  '("render_3d_url" IS NULL OR NOT "render_3d_quote_requested") AND ("render_3d_quote_requested" OR "render_3d_quote_brief" IS NULL)',
)
@Index('idx_events_starts_at_id', ['startsAt', 'id'])
@Index('idx_events_merchant_starts_at_id', ['merchantId', 'startsAt', 'id'])
export class EventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'merchant_id', type: 'uuid', nullable: true, select: false })
  merchantId?: string | null;

  @ManyToOne(() => MerchantEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'merchant_id', foreignKeyConstraintName: 'fk_events_merchant_id' })
  merchant?: MerchantEntity | null;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt!: Date | null;

  @Column({ name: 'time_zone', type: 'varchar', length: 100, default: 'UTC' })
  timeZone!: string;

  @Column({ name: 'venue_name', type: 'varchar', length: 200, nullable: true })
  venueName!: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  address!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true, select: false })
  category?: string | null;

  @Column({ name: 'postal_code', type: 'varchar', length: 32, nullable: true })
  postalCode!: string | null;

  @Column({ name: 'country_code', type: 'varchar', length: 2, nullable: true })
  countryCode!: string | null;

  @Column({ name: 'online_url', type: 'text', nullable: true })
  onlineUrl!: string | null;

  @Column({ name: 'render_3d_url', type: 'varchar', length: 2048, nullable: true })
  render3dUrl!: string | null;

  @Column({ name: 'render_3d_quote_requested', type: 'boolean', default: false, select: false })
  render3dQuoteRequested?: boolean;

  @Column({ name: 'render_3d_quote_brief', type: 'text', nullable: true, select: false })
  render3dQuoteBrief?: string | null;

  @Column({ type: 'integer', nullable: true })
  capacity!: number | null;

  @Column({ name: 'ticket_inventory_id', type: 'uuid', nullable: true, select: false, insert: false, update: false })
  ticketInventoryId?: string | null;

  @Column({ name: 'gates_frozen_at', type: 'timestamptz', nullable: true, select: false })
  gatesFrozenAt?: Date | null;

  @Column({
    type: 'enum',
    enum: EventStatusEnum,
    enumName: 'event_status',
    default: EventStatusEnum.Draft,
  })
  status!: EventStatusEnum;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', select: false })
  deletedAt?: Date | null;
}
