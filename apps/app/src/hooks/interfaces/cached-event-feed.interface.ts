import type { EventSummaryInterface } from '../../api/interfaces/event-summary.interface';

export interface CachedEventFeedInterface {
  events: EventSummaryInterface[];
  hasMore: boolean;
  storedAt: number;
}
