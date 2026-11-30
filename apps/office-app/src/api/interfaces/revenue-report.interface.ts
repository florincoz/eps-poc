import type { AnalyticsWindowInterface } from './analytics-window.interface';
import type { RevenueCurrencyTotalsInterface } from './revenue-currency-totals.interface';
import type { RevenueEventRowInterface } from './revenue-event-row.interface';
import type { RevenueOrganizerRowInterface } from './revenue-organizer-row.interface';

export interface RevenueReportInterface {
  window: AnalyticsWindowInterface;
  feeBasis: string;
  totals: RevenueCurrencyTotalsInterface[];
  byEvent: RevenueEventRowInterface[];
  byOrganizer?: RevenueOrganizerRowInterface[];
}
