import type { ActivityMetricsInterface } from './activity-metrics.interface';

export interface DemandBreakdownRowInterface extends ActivityMetricsInterface {
  eventId?: string | null;
  name?: string | null;
  city?: string | null;
  venue?: string | null;
  category?: string | null;
}
