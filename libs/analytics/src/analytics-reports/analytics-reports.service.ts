import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AnalyticsForecastService } from '../analytics-forecast/analytics-forecast.service';
import { AnalyticsInsightsService } from '../analytics-insights/analytics-insights.service';
import { AnalyticsRefreshService } from '../analytics-refresh/analytics-refresh.service';
import { analyticsWindow, dayMs, publicWindow, utcDate, windowParameters } from '../analytics-window.utils';
import type { AnalyticsQueryDto } from '../dtos/analytics-query.dto';
import type { AnalyticsWindowInterface } from '../interfaces/analytics-window.interface';
import { activityMetrics, funnelMetrics } from './analytics-metrics.utils';
import { demandOutlook, eventPlanningDrafts, insightDrafts } from './analytics-report-insights.utils';
import {
  breakdownSql, currentTotalsSql, merchantBreakdownSql, periodJourneysSql, periodVolumesSql, planningEventActivitySql,
  scopedEventsSql, weeklyJourneysSql, weeklyVolumesSql,
} from './analytics-reports.sql';
import {
  attributedSearchCountSql, historicalDemandSql, interestTermsSql, officeLowResultsSql,
  officeSearchSummarySql, planningSearchDemandSql, supplyGapsSql, weeklySearchSql,
} from './analytics-search.sql';
import type { ActivityBreakdownInterface } from './interfaces/activity-breakdown.interface';
import type { AnalyticsFunnelInterface } from './interfaces/analytics-funnel.interface';
import type { AnalyticsRefreshStateInterface } from './interfaces/analytics-refresh-state.interface';
import type { AnalyticsVolumeInterface } from './interfaces/analytics-volume.interface';
import type { DemandHistoryInterface } from './interfaces/demand-history.interface';
import type { PlanningEventActivityInterface } from './interfaces/planning-event-activity.interface';
import type { PlanningSearchDemandInterface } from './interfaces/planning-search-demand.interface';
import type { SearchInterestInterface } from './interfaces/search-interest.interface';
import type { SupplyGapInterface } from './interfaces/supply-gap.interface';

type WindowKey = { week: Date; period: 'current' | 'previous' };
type Period = WindowKey & AnalyticsVolumeInterface & { starts: Date; ends: Date };

@Injectable()
export class AnalyticsReportsService {
  constructor(
    private readonly database: DataSource,
    private readonly refresh: AnalyticsRefreshService,
    private readonly forecast: AnalyticsForecastService,
    private readonly insight: AnalyticsInsightsService,
  ) {}

  async overview(merchantId: string | null, query: AnalyticsQueryDto) {
    const window = analyticsWindow(merchantId, query);
    return this.read(window, async (manager, state) => {
      const params = windowParameters(window);
      const officeWide = this.isOfficeWide(window);
      const behavior = await this.behavior(manager, window);
      const breakdown: ActivityBreakdownInterface[] = await manager.query(breakdownSql, params);
      const terms: SearchInterestInterface[] = await manager.query(interestTermsSql(officeWide), params);
      const [search]: { searches: number }[] = await manager.query(
        officeWide ? officeSearchSummarySql : attributedSearchCountSql, params,
      );
      const report = {
        ...state, window: publicWindow(window), ...behavior,
        search: { ...search, topInterests: terms },
        demand: {
          byCity: breakdown.filter((row) => row.dimension === 'city')
            .map((row) => ({ city: row.city, ...activityMetrics(row) })),
          byVenue: breakdown.filter((row) => row.dimension === 'venue')
            .map((row) => ({ city: row.city, venue: row.venue, ...activityMetrics(row) })),
          byCategory: breakdown.filter((row) => row.dimension === 'category')
            .map((row) => ({ category: row.category, ...activityMetrics(row) })),
          byEvent: breakdown.filter((row) => row.dimension === 'event')
            .map((row) => ({ eventId: row.eventId, name: row.name, ...activityMetrics(row) })),
        },
      };
      if (merchantId !== null) {
        return report;
      }
      const merchants: (AnalyticsVolumeInterface & {
        merchantId: string | null; merchantName: string | null; matchedSearches: number;
      })[] = await manager.query(merchantBreakdownSql, params);
      return {
        ...report,
        office: {
          byMerchant: merchants.map((row) => ({
            merchantId: row.merchantId, merchantName: row.merchantName,
            matchedSearches: row.matchedSearches, ...activityMetrics(row),
          })),
          lowResultSearches: officeWide ? await manager.query(officeLowResultsSql, params) : [],
        },
      };
    });
  }

  async trends(merchantId: string | null, query: AnalyticsQueryDto) {
    const window = analyticsWindow(merchantId, query);
    return this.read(window, async (manager, state) => {
      const params = windowParameters(window);
      const weeks: Period[] = await manager.query(weeklyVolumesSql, params);
      const journeys: (WindowKey & AnalyticsFunnelInterface)[] = await manager.query(weeklyJourneysSql, params);
      const searches: (WindowKey & { searches: number })[] = await manager.query(
        weeklySearchSql(this.isOfficeWide(window)), params,
      );
      const windowKey = ({ week, period }: WindowKey) => `${week.toISOString()}:${period}`;
      const searchCounts = new Map(searches.map((row) => [windowKey(row), row.searches]));
      const funnels = new Map(journeys.map((row) => [windowKey(row), row]));
      const previous = new Map(weeks.filter((row) => row.period === 'previous')
        .map((row) => [row.week.toISOString(), row]));
      const weeklyPeriod = (row: Period) => ({
        ...this.period(row, funnels.get(windowKey(row))!),
        searches: searchCounts.get(windowKey(row)) ?? 0,
      });
      return {
        ...state, window: publicWindow(window),
        weeks: weeks.filter((row) => row.period === 'current').map((row) => {
          const week = row.week.toISOString();
          return {
            week: week.slice(0, 10),
            current: weeklyPeriod(row),
            previous: weeklyPeriod(previous.get(week)!),
          };
        }),
      };
    });
  }

  async event(merchantId: string | null, eventId: string, query: AnalyticsQueryDto) {
    const window = analyticsWindow(merchantId, query, eventId);
    return this.read(window, async (manager, state) => {
      const [forecast] = await this.forecast.forecasts(manager, window, new Date(), true);
      const topInterests: SearchInterestInterface[] = await manager.query(
        interestTermsSql(false), windowParameters(window),
      );
      const { name, city, category, capacity, startsAt } = forecast;
      return {
        ...state, window: publicWindow(window),
        event: { eventId: window.eventId, name, city, category, capacity, startsAt },
        ...await this.behavior(manager, window),
        topInterests, forecast,
      };
    });
  }

  async insights(merchantId: string | null, query: AnalyticsQueryDto) {
    const window = analyticsWindow(merchantId, query);
    const now = new Date();
    const { terms, drafts, ...report } = await this.read(window, async (manager, state) => {
      const params = windowParameters(window);
      const officeWide = this.isOfficeWide(window);
      const today = utcDate(now.getTime());
      const terms: SearchInterestInterface[] = await manager.query(interestTermsSql(officeWide), params);
      const breakdown: ActivityBreakdownInterface[] = await manager.query(breakdownSql, params);
      const forecasts = await this.forecast.forecasts(manager, window, now);
      const history: DemandHistoryInterface[] = state.trackingStartedAt.getTime() <= Date.parse(today) - 28 * dayMs
        ? await manager.query(historicalDemandSql(officeWide), [...params, today]) : [];
      const gaps: SupplyGapInterface[] = merchantId === null
        ? await manager.query(supplyGapsSql(officeWide), [...params, now]) : [];
      return {
        ...state, window: publicWindow(window), terms, drafts: insightDrafts(window, now, breakdown, gaps, history, forecasts),
        forecasts, demandOutlook: demandOutlook(today, history),
        ...(merchantId === null ? {
          office: { supplyGaps: gaps, supplyWindow: { from: now, to: new Date(now.getTime() + 7 * dayMs) } },
        } : {}),
      };
    });
    return { ...report, ...await this.insight.suggestions(window, report.refreshedAt, terms, drafts) };
  }

  async eventPlanningSuggestions() {
    const recent = analyticsWindow(null, {});
    const now = new Date();
    const { history, refreshedAt, drafts } = await this.read(recent, async (manager, state) => {
      const history = { ...recent, from: utcDate(state.trackingStartedAt.getTime()) };
      const params = windowParameters(history);
      const demand: PlanningSearchDemandInterface[] = await manager.query(planningSearchDemandSql, params);
      const activity: PlanningEventActivityInterface[] = await manager.query(planningEventActivitySql, params);
      const gaps: SupplyGapInterface[] = await manager.query(supplyGapsSql(true), [...windowParameters(recent), now]);
      const drafts = eventPlanningDrafts(publicWindow(history), publicWindow(recent), demand, activity, gaps);
      return { history, refreshedAt: state.refreshedAt, drafts };
    });
    const { source, actionCards } = await this.insight.suggestions(history, refreshedAt, [], drafts);
    return { source, actionCards };
  }

  private async read<T>(
    window: AnalyticsWindowInterface,
    report: (manager: EntityManager, state: AnalyticsRefreshStateInterface) => Promise<T>,
  ): Promise<T> {
    await this.refresh.refresh();
    return this.database.transaction('REPEATABLE READ', async (manager) => {
      if (window.eventId) {
        const found: { id: string }[] = await manager.query(`
          WITH scoped_events AS (${scopedEventsSql})
          SELECT id FROM scoped_events WHERE $1::date < $2::date AND deleted_at IS NULL
        `, windowParameters(window));
        if (!found.length) {
          throw new NotFoundException('Event not found');
        }
      }
      const [state]: AnalyticsRefreshStateInterface[] = await manager.query(`
        SELECT refreshed_at AS "refreshedAt", tracking_started_at AS "trackingStartedAt" FROM analytics_refresh_state
      `);
      return report(manager, state);
    });
  }

  private isOfficeWide(window: AnalyticsWindowInterface): boolean {
    return window.merchantId === null && window.eventId === null;
  }

  private async behavior(manager: EntityManager, window: AnalyticsWindowInterface) {
    const params = windowParameters(window);
    const [currentTotals]: { events: number; rsvps: number; declines: number; likes: number }[]
      = await manager.query(currentTotalsSql, params);
    const periods: Period[] = await manager.query(periodVolumesSql, params);
    const journeys: (WindowKey & AnalyticsFunnelInterface)[] = await manager.query(periodJourneysSql, params);
    const getPeriod = (period: Period['period']) => this.period(
      periods.find((row) => row.period === period)!, journeys.find((row) => row.period === period)!,
    );
    return {
      currentTotals,
      current: getPeriod('current'),
      previous: getPeriod('previous'),
    };
  }

  private period(period: Period, funnel: AnalyticsFunnelInterface) {
    return {
      from: utcDate(period.starts.getTime()), to: utcDate(period.ends.getTime()),
      ...activityMetrics(period), funnel: funnelMetrics(funnel),
    };
  }
}
