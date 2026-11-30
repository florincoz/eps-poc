import type { estimateRsvps } from '../analytics-forecast/analytics-forecast-model.utils';
import type { InsightDraftInterface } from '../analytics-insights/interfaces/insight-draft.interface';
import { dayMs, utcDate } from '../analytics-window.utils';
import type { AnalyticsWindowInterface } from '../interfaces/analytics-window.interface';
import { ratio } from './analytics-metrics.utils';
import type { ActivityBreakdownInterface } from './interfaces/activity-breakdown.interface';
import type { DemandHistoryInterface } from './interfaces/demand-history.interface';
import type { SupplyGapInterface } from './interfaces/supply-gap.interface';

export function demandOutlook(today: string, history: DemandHistoryInterface[]) {
  return {
    status: history.length ? 'estimated' as const : 'insufficient_history' as const,
    range: { from: today, to: utcDate(Date.parse(today) + 7 * dayMs) },
    segments: history.map(({ dimension, city, category, latest, previous, earlier, oldest }) => {
      const counts = [latest, previous, earlier, oldest];
      return {
        dimension, city, category, weeklySearches: counts,
        estimatedSearches: {
          lower: Math.min(...counts),
          estimated: Math.round((4 * latest + 3 * previous + 2 * earlier + oldest) / 10),
          upper: Math.max(...counts),
        },
      };
    }),
  };
}

export function insightDrafts(
  window: AnalyticsWindowInterface, now: Date, breakdown: ActivityBreakdownInterface[],
  gaps: SupplyGapInterface[], history: DemandHistoryInterface[], forecasts: ReturnType<typeof estimateRsvps>[],
) {
  const drafts: InsightDraftInterface[] = [];
  const range = { from: window.from, to: window.to };
  for (const gap of gaps.slice(0, 3)) {
    const demand = history.find((entry) => entry.city === gap.city && entry.category === gap.category);
    const figures: Record<string, number> = { searches: gap.searches, upcomingEvents: gap.upcomingEvents };
    if (demand && demand.latest > demand.previous) {
      figures.latestWeekSearches = demand.latest;
      figures.previousWeekSearches = demand.previous;
    }
    drafts.push({
      id: `supply:${JSON.stringify([gap.city, gap.category])}`, range, figures,
      target: { city: gap.city, category: gap.category },
      recommendation: 'Ask nearby merchants to publish more events in this category for the coming week.',
    });
  }
  for (const event of breakdown.filter((row) => row.eventId && row.detailViews >= 10
      && row.rsvps / row.detailViews < 0.15).slice(0, 3)) {
    drafts.push({
      id: `conversion:${event.eventId}`, range,
      target: { eventId: event.eventId!, eventName: event.name ?? undefined },
      figures: { detailViews: event.detailViews, rsvps: event.rsvps,
        rsvpsPerDetailView: ratio(event.rsvps, event.detailViews)! },
      recommendation: 'Review the event description and RSVP instructions to make the next step clearer.',
    });
  }
  for (const event of forecasts) {
    if (event.status !== 'estimated' || event.capacity === null || event.capacitySignal === 'uncertain') {
      continue;
    }
    drafts.push({
      id: `capacity:${event.eventId}:${event.capacitySignal}`,
      range: { from: now.toISOString(), to: event.startsAt.toISOString() },
      target: { eventId: event.eventId, eventName: event.name, city: event.city ?? undefined },
      figures: { confirmedRsvps: event.confirmedRsvps, capacity: event.capacity,
        estimatedRsvps: event.estimatedRsvps.estimated,
        lowerRsvps: event.estimatedRsvps.lower, upperRsvps: event.estimatedRsvps.upper },
      recommendation: event.capacitySignal === 'likely_to_fill'
        ? 'Prepare a waitlist or consider offering another session.'
        : 'Share the event with an audience interested in this category to improve attendance.',
    });
  }
  return drafts.slice(0, 8);
}
