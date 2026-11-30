export interface AnalyticsCardInteractionInterface {
  id: string;
  eventId: string;
  kind: 'impression' | 'click';
  occurredAtMs: number | null;
}
