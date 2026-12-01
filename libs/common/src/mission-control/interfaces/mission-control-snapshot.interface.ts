import type { MissionControlIncident, MissionControlStatus } from '../mission-control.types';
import type { MissionControlLogInterface } from './mission-control-log.interface';
import type { MissionControlMetricsInterface } from './mission-control-metrics.interface';
import type { MissionControlSampleInterface } from './mission-control-sample.interface';

export interface MissionControlSnapshotInterface {
  status: MissionControlStatus;
  elapsedSeconds: number;
  arrivalWindowSeconds: number;
  arrivalTarget: number;
  baselineArrivals: number;
  inventoryCapacity: number;
  admissionRate: number;
  checkoutCapacity: number;
  openingLotterySeconds: number;
  speed: number;
  incidents: Partial<Record<MissionControlIncident, number>>;
  queuedIncidents: MissionControlIncident[];
  metrics: MissionControlMetricsInterface;
  flow: {
    queued: number;
    admitted: number;
    reserved: number;
    orders: number;
    databaseWrites: number;
    primaryPayments: number;
    backupPayments: number;
  };
  history: MissionControlSampleInterface[];
  events: MissionControlLogInterface[];
}
