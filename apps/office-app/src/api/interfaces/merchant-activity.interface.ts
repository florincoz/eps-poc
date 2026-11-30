import type { ActivityMetricsInterface } from './activity-metrics.interface';

export interface MerchantActivityInterface extends ActivityMetricsInterface {
  merchantId: string | null;
  merchantName: string | null;
  matchedSearches: number;
}
