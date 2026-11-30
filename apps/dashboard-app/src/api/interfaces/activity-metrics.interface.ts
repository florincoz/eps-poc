import type { AnalyticsRatesInterface } from './analytics-rates.interface';
import type { AnalyticsVolumeInterface } from './analytics-volume.interface';

export interface ActivityMetricsInterface {
  volume: AnalyticsVolumeInterface;
  rates: AnalyticsRatesInterface;
}
