import { Column, Entity, Index, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { EventEntity } from './event.entity';

@Entity('event_search_documents')
@Index('idx_event_search_documents_available', ['availableAt', 'eventId'])
@Index('idx_event_search_documents_keywords', { synchronize: false })
export class EventSearchDocumentEntity {
  @PrimaryColumn({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @OneToOne(() => EventEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id', foreignKeyConstraintName: 'fk_event_search_documents_event' })
  event!: EventEntity;

  @Column({ type: 'text' })
  document!: string;

  @Column({ type: 'vector', nullable: true, select: false })
  embedding!: number[] | null;

  @Column({ name: 'embedding_model', type: 'text', nullable: true })
  embeddingModel!: string | null;

  @Column({ name: 'available_at', type: 'timestamptz', default: () => 'now()' })
  availableAt!: Date;

  @Column({ name: 'lease_token', type: 'uuid', nullable: true })
  leaseToken!: string | null;
}
