import type { MissionControlMetricsInterface } from './mission-control-metrics.interface';

export interface MissionControlSampleInterface extends Pick<MissionControlMetricsInterface,
  'edgeRps' | 'apiRps' | 'queue' | 'primaryPaymentFailures' | 'backupPaymentFailures'> {
  second: number;
}
