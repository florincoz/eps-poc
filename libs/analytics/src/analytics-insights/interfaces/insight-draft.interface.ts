export interface InsightDraftInterface {
  id: string;
  recommendation: string;
  figures: Record<string, number>;
  range: { from: string; to: string };
  target: { eventId?: string; eventName?: string; city?: string; category?: string };
}
