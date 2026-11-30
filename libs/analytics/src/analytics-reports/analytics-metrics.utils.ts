import type { AnalyticsFunnelInterface } from './interfaces/analytics-funnel.interface';
import type { AnalyticsVolumeInterface } from './interfaces/analytics-volume.interface';

export function ratio(numerator: number, denominator: number): number | null {
  return denominator ? Math.round(10_000 * numerator / denominator) / 10_000 : null;
}

export function activityMetrics({
  impressions, clicks, detailViews, rsvps, declines, likes, unlikes,
}: AnalyticsVolumeInterface) {
  return {
    volume: { impressions, clicks, detailViews, rsvps, declines, likes, unlikes },
    rates: {
      viewsPerImpression: ratio(detailViews, impressions),
      rsvpsPerDetailView: ratio(rsvps, detailViews),
    },
  };
}
export function funnelMetrics({
  impressedSessions, viewedSessions, confirmedSessions,
}: AnalyticsFunnelInterface) {
  return {
    impressedSessions, viewedSessions, confirmedSessions,
    impressionToView: ratio(viewedSessions, impressedSessions),
    viewToRsvp: ratio(confirmedSessions, viewedSessions),
  };
}
