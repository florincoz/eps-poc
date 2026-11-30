import type { AnalyticsVolumeInterface } from '../api/interfaces/analytics-volume.interface';

const wholeNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const compactNumber = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const dayMilliseconds = 86_400_000;

export type VolumeMetric = keyof AnalyticsVolumeInterface;
export type TrendMetric = VolumeMetric | 'searches';

export const metricLabels: Record<TrendMetric, string> = {
  impressions: 'Impressions',
  clicks: 'Card clicks',
  detailViews: 'Detail views',
  rsvps: 'Reservations',
  declines: 'Can’t go',
  likes: 'Likes',
  unlikes: 'Likes removed',
  searches: 'Searches',
};

export const metricDescriptions: Record<TrendMetric, string> = {
  impressions: 'Times an event card was shown',
  clicks: 'Clicks on event cards',
  detailViews: 'Event pages opened',
  rsvps: 'Spots reserved',
  declines: 'Guests who said they can’t go',
  likes: 'Likes added',
  unlikes: 'Likes removed',
  searches: 'Smart searches that matched',
};

export function formatCount(value: number): string {
  return Math.abs(value) >= 10_000 ? compactNumber.format(value) : wholeNumber.format(value);
}

export function formatRate(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return '—';
  }
  const percent = value * 100;
  return `${percent < 10 && percent !== 0 ? percent.toFixed(1) : Math.round(percent)}%`;
}

export function ratio(numerator: number, denominator: number): number | null {
  return denominator ? numerator / denominator : null;
}

export function describeChange(current: number, previous: number) {
  if (previous === 0) {
    return current === 0
      ? { label: 'No change', direction: 'flat' as const }
      : { label: 'New', direction: 'up' as const };
  }
  const change = (current - previous) / previous;
  if (Math.abs(change) < 0.005) {
    return { label: '0%', direction: 'flat' as const };
  }
  const percent = Math.abs(change * 100);
  const label = `${change > 0 ? '+' : '−'}${percent >= 100 ? Math.round(percent) : percent.toFixed(percent < 10 ? 1 : 0)}%`;
  return { label, direction: change > 0 ? ('up' as const) : ('down' as const) };
}

export function formatShortDate(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate),
  );
}

export function formatDateTime(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(isoDate));
}

export function formatRange(from: string, to: string): string {
  const lastDay = new Date(Date.parse(`${to}T00:00:00Z`) - dayMilliseconds).toISOString().slice(0, 10);
  return `${formatShortDate(from)} – ${formatShortDate(lastDay)}`;
}

export function analyticsRange(days: number): { from: string; to: string } {
  const tomorrow = new Date();
  tomorrow.setUTCHours(0, 0, 0, 0);
  const to = new Date(tomorrow.getTime() + dayMilliseconds);
  const from = new Date(to.getTime() - days * dayMilliseconds);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

export function titleCase(text: string | null | undefined): string {
  if (!text) {
    return 'Unknown';
  }
  return text.replace(/(^|[\s-])(\p{L})/gu, (match, separator: string, letter: string) => separator + letter.toUpperCase());
}
