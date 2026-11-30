import type { AnalyticsWindowInterface } from './analytics-window.interface';

export interface AnalyticsReportStateInterface {
  refreshedAt: string | null;
  trackingStartedAt: string;
  window: AnalyticsWindowInterface;
}
