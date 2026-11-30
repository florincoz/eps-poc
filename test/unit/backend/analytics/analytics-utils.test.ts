import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { estimateRsvps } from '../../../../libs/analytics/src/analytics-forecast/analytics-forecast-model.utils';
import type { ForecastComparableInterface } from '../../../../libs/analytics/src/analytics-forecast/interfaces/forecast-comparable.interface';
import type { ForecastTargetInterface } from '../../../../libs/analytics/src/analytics-forecast/interfaces/forecast-target.interface';
import { activityMetrics, funnelMetrics, ratio } from '../../../../libs/analytics/src/analytics-reports/analytics-metrics.utils';
import { demandOutlook } from '../../../../libs/analytics/src/analytics-reports/analytics-report-insights.utils';
import { analyticsWindow, dayMs } from '../../../../libs/analytics/src/analytics-window.utils';

describe('analytics window', () => {
  it('normalizes filters and keeps the requested range', () => {
    expect(analyticsWindow('merchant-1', { from: '2026-11-01', to: '2026-12-01', city: 'Bucharest', category: 'Music' })).toEqual({
      from: '2026-11-01',
      to: '2026-12-01',
      merchantId: 'merchant-1',
      eventId: null,
      city: 'bucharest',
      category: 'music',
    });
  });

  it('defaults to the last 28 days, ending tomorrow', () => {
    const window = analyticsWindow(null, {});
    expect((Date.parse(window.to) - Date.parse(window.from)) / dayMs).toBe(28);
    expect(Date.parse(window.to)).toBeGreaterThan(Date.now());
  });

  it('rejects empty, reversed or too long ranges and mismatched events', () => {
    expect(() => analyticsWindow(null, { from: '2026-12-01', to: '2026-12-01' })).toThrow(BadRequestException);
    expect(() => analyticsWindow(null, { from: '2026-01-01', to: '2026-12-01' })).toThrow(BadRequestException);
    expect(() => analyticsWindow(null, { eventId: 'a' }, 'b')).toThrow('eventId must match the event in the route');
  });
});

describe('analytics metrics', () => {
  it('rounds rates to four decimals and avoids dividing by zero', () => {
    expect(ratio(1, 3)).toBe(0.3333);
    expect(ratio(1, 0)).toBeNull();
  });

  it('derives conversion rates from activity and funnels', () => {
    const activity = activityMetrics({ impressions: 200, clicks: 40, detailViews: 50, rsvps: 10, declines: 2, likes: 5, unlikes: 1 });
    expect(activity.rates).toEqual({ viewsPerImpression: 0.25, rsvpsPerDetailView: 0.2 });
    expect(funnelMetrics({ impressedSessions: 100, viewedSessions: 40, confirmedSessions: 0 })).toMatchObject({
      impressionToView: 0.4,
      viewToRsvp: 0,
    });
  });

  it('weights recent weeks most in the demand outlook', () => {
    const outlook = demandOutlook('2026-11-30', [
      { dimension: 'city', city: 'bucharest', category: null, latest: 40, previous: 30, earlier: 20, oldest: 10 },
    ]);
    expect(outlook.status).toBe('estimated');
    expect(outlook.range).toEqual({ from: '2026-11-30', to: '2026-12-07' });
    expect(outlook.segments[0].estimatedSearches).toEqual({ lower: 10, estimated: 30, upper: 40 });
    expect(demandOutlook('2026-11-30', []).status).toBe('insufficient_history');
  });
});

describe('reservation forecast', () => {
  const now = new Date('2026-11-30T12:00:00Z');

  function target(overrides: Partial<ForecastTargetInterface> = {}): ForecastTargetInterface {
    return {
      eventId: 'event-1',
      name: 'Jazz in the Attic',
      merchantId: 'merchant-1',
      city: 'bucharest',
      category: 'music',
      startsAt: new Date(now.getTime() + 7 * dayMs),
      capacity: 100,
      confirmedRsvps: 60,
      observedFrom: new Date(now.getTime() - 7 * dayMs),
      recentNetRsvps: 20,
      status: 'published',
      ...overrides,
    };
  }

  // Six past editions, a month apart: 60 reserved a week out, ending at 85.
  function pastEditions(count = 6): ForecastComparableInterface[] {
    return Array.from({ length: count }, (_, index) => {
      const startsAt = new Date(Date.parse('2026-01-01T19:00:00Z') + index * 30 * dayMs);
      const cutoff = new Date(startsAt.getTime() - 7 * dayMs);
      return { startsAt, cutoff, paceFrom: new Date(cutoff.getTime() - 7 * dayMs), atCutoff: 60, paceNet: 20, finalRsvps: 85, capacity: 100 };
    });
  }

  it('blends recent pace with comparable events and back-tests itself', () => {
    expect(estimateRsvps(target(), now, pastEditions())).toMatchObject({
      status: 'estimated',
      method: 'blended',
      estimatedRsvps: { lower: 81, estimated: 83, upper: 87 },
      capacitySignal: 'uncertain',
      comparableEvents: 6,
      validation: { cutoffs: 3, baselineMeanAbsoluteError: 5, blendedMeanAbsoluteError: 2 },
    });
  });

  it('never forecasts past capacity and flags events likely to sell out', () => {
    const forecast = estimateRsvps(target({ capacity: 70 }), now, pastEditions());
    expect(forecast).toMatchObject({ estimatedRsvps: { lower: 70, estimated: 70, upper: 70 }, capacitySignal: 'likely_to_fill' });
  });

  it('waits for enough history before estimating', () => {
    expect(estimateRsvps(target(), now, pastEditions(4))).toMatchObject({ status: 'insufficient_history', comparableEvents: 4 });
    expect(estimateRsvps(target({ observedFrom: new Date(now.getTime() - dayMs) }), now, pastEditions())).toMatchObject({
      status: 'insufficient_history',
      daysOfPace: 1,
    });
  });

  it('skips events that are not upcoming and published', () => {
    expect(estimateRsvps(target({ status: 'draft' }), now, pastEditions()).status).toBe('not_upcoming');
    expect(estimateRsvps(target({ startsAt: new Date(now.getTime() - dayMs) }), now, pastEditions()).status).toBe('not_upcoming');
  });
});
