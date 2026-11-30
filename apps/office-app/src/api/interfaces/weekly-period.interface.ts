import type { AnalyticsPeriodInterface } from './analytics-period.interface';

export interface WeeklyPeriodInterface extends AnalyticsPeriodInterface {
  searches: number;
}
