export interface AnalyticsSearchActivityInterface {
  sessionId: string;
  requestId?: string;
  term: string;
  city?: string;
  category?: string;
  rankedEventIds: string[];
}
