import type { MissionControlMetricsInterface } from './mission-control-metrics.interface';

export interface MissionControlSampleInterface extends Pick<MissionControlMetricsInterface,
  'edgeRps' | 'apiRps' | 'queue' | 'available' | 'reserved' | 'sold' | 'paymentSuccesses' | 'paymentFailures' |
  'uncertainPayments' | 'primaryPaymentSuccesses' | 'primaryPaymentFailures' | 'backupPaymentSuccesses' | 'backupPaymentFailures'> {
  second: number;
  queueEntriesPerSecond: number;
  checkoutAdmissionsPerSecond: number;
}
