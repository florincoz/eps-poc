import type { AnalyticsReportStateInterface } from './analytics-report-state.interface';
import type { WeeklyTrendInterface } from './weekly-trend.interface';

export interface AnalyticsTrendsInterface extends AnalyticsReportStateInterface {
  weeks: WeeklyTrendInterface[];
}
