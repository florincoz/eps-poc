import type { ActivityMetricsInterface } from './activity-metrics.interface';
import type { AnalyticsFunnelInterface } from './analytics-funnel.interface';

export interface AnalyticsPeriodInterface extends ActivityMetricsInterface {
  from: string;
  to: string;
  funnel: AnalyticsFunnelInterface;
}
