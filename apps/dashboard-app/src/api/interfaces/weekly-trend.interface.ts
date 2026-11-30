import type { WeeklyPeriodInterface } from './weekly-period.interface';

export interface WeeklyTrendInterface {
  week: string;
  current: WeeklyPeriodInterface;
  previous: WeeklyPeriodInterface;
}
