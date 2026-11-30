import type { AnalyticsPeriodInterface } from './analytics-period.interface';
import type { AnalyticsReportStateInterface } from './analytics-report-state.interface';
import type { CurrentTotalsInterface } from './current-totals.interface';
import type { ReservationForecastInterface } from './reservation-forecast.interface';
import type { SearchInterestInterface } from './search-interest.interface';

export interface EventAnalyticsInterface extends AnalyticsReportStateInterface {
  event: {
    eventId: string;
    name: string;
    city: string | null;
    category: string | null;
    capacity: number | null;
    startsAt: string;
  };
  currentTotals: CurrentTotalsInterface;
  current: AnalyticsPeriodInterface;
  previous: AnalyticsPeriodInterface;
  topInterests: SearchInterestInterface[];
  forecast: ReservationForecastInterface;
}
