import { requestJson } from './api-client';
import type { AnalyticsInsightsInterface } from './interfaces/analytics-insights.interface';
import type { AnalyticsOverviewInterface } from './interfaces/analytics-overview.interface';
import type { AnalyticsQueryInterface } from './interfaces/analytics-query.interface';
import type { AnalyticsTrendsInterface } from './interfaces/analytics-trends.interface';
import type { EventAnalyticsInterface } from './interfaces/event-analytics.interface';
import type { RevenueReportInterface } from './interfaces/revenue-report.interface';

function queryString(query: AnalyticsQueryInterface): string {
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) {
      parameters.set(key, value);
    }
  }
  const text = parameters.toString();
  return text ? `?${text}` : '';
}

export function getAnalyticsOverview(query: AnalyticsQueryInterface, accessToken: string) {
  return requestJson<AnalyticsOverviewInterface>(`/analytics/overview${queryString(query)}`, { accessToken });
}

export function getAnalyticsTrends(query: AnalyticsQueryInterface, accessToken: string) {
  return requestJson<AnalyticsTrendsInterface>(`/analytics/trends${queryString(query)}`, { accessToken });
}

export function getAnalyticsInsights(query: AnalyticsQueryInterface, accessToken: string) {
  return requestJson<AnalyticsInsightsInterface>(`/analytics/insights${queryString(query)}`, { accessToken });
}

export function getEventAnalytics(eventId: string, query: AnalyticsQueryInterface, accessToken: string) {
  return requestJson<EventAnalyticsInterface>(
    `/analytics/events/${encodeURIComponent(eventId)}${queryString({ ...query, eventId: undefined })}`,
    { accessToken },
  );
}

export function getRevenueReport(query: AnalyticsQueryInterface, accessToken: string) {
  return requestJson<RevenueReportInterface>(`/analytics/revenue${queryString(query)}`, { accessToken });
}
