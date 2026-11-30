import type { EventSummaryInterface } from '../../api/interfaces/event-summary.interface';

export interface EventFeedStateInterface {
  status: 'loading' | 'ready' | 'error';
  events: EventSummaryInterface[];
  resolvedQuery: string;
  hasMore: boolean;
  isLoadingMore: boolean;
  error: string | null;
  loadMoreError: string | null;
}
