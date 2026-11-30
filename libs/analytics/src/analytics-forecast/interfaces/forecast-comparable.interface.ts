export interface ForecastComparableInterface {
  startsAt: Date;
  cutoff: Date;
  paceFrom: Date;
  atCutoff: number;
  paceNet: number;
  finalRsvps: number;
  capacity: number | null;
}
