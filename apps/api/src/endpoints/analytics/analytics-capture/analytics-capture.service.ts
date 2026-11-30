import { AnalyticsCaptureRepository } from '@eps-nibiru/eps-db';
import { ConflictException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type { SearchEventsDto } from '../../events/dtos/search-events.dto';
import type { AnalyticsBatchDto } from '../dtos/analytics-batch.dto';
import type { AnalyticsRequestInterface } from '../interfaces/analytics-request.interface';

@Injectable()
export class AnalyticsCaptureService {
  constructor(private readonly analytics: AnalyticsCaptureRepository) {}

  async recordSearch(
    query: SearchEventsDto,
    rankedEventIds: string[],
    tracking: AnalyticsRequestInterface,
  ): Promise<void> {
    if (!query.q || query.offset !== 0) {
      return;
    }
    const term = query.q.toLowerCase()
      .replace(/\b(?:https?:\/\/|www\.)\S+|\S+@\S+|\+?\d[\d(). -]{6,}\d/giu, ' ')
      .replace(/\s+/gu, ' ').trim().slice(0, 500) || '[redacted]';
    await this.analytics.recordSearch({
      ...tracking,
      rankedEventIds,
      term,
      city: query.searchCity?.toLowerCase().slice(0, 100),
      category: query.searchCategory?.toLowerCase().slice(0, 100),
    });
  }

  recordDetailView(eventId: string, tracking: AnalyticsRequestInterface): Promise<void> {
    return this.analytics.recordDetailView(eventId, tracking.sessionId, tracking.requestId);
  }

  async recordBatch({ sessionId, interactions }: AnalyticsBatchDto) {
    const events = interactions.map(({ occurredAt, ...interaction }) => ({
      ...interaction,
      occurredAtMs: occurredAt ? Date.parse(occurredAt) : null,
    }));
    const recorded = await this.analytics.recordCardInteractions(sessionId, events);
    return { recorded };
  }

  async recordMutation(
    tracking: AnalyticsRequestInterface,
    customerId: string,
    eventId: string,
    operation: 'attendance' | 'like',
    action: string,
    mutate: (manager: EntityManager) => Promise<void>,
  ): Promise<void> {
    const receiptKey = tracking.requestId
      ? createHash('sha256')
        .update(JSON.stringify([customerId, eventId.toLowerCase(), operation, tracking.requestId]))
        .digest()
      : undefined;
    const accepted = await this.analytics.runTrackedMutation(tracking.sessionId, receiptKey, action, mutate);
    if (!accepted) {
      throw new ConflictException('Analytics request ID has already been used for another action');
    }
  }
}
