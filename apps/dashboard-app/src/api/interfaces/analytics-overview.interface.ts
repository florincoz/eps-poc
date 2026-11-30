import type { AnalyticsPeriodInterface } from './analytics-period.interface';
import type { AnalyticsReportStateInterface } from './analytics-report-state.interface';
import type { CurrentTotalsInterface } from './current-totals.interface';
import type { DemandBreakdownRowInterface } from './demand-breakdown-row.interface';
import type { LowResultSearchInterface } from './low-result-search.interface';
import type { MerchantActivityInterface } from './merchant-activity.interface';
import type { SearchSummaryInterface } from './search-summary.interface';

export interface AnalyticsOverviewInterface extends AnalyticsReportStateInterface {
  currentTotals: CurrentTotalsInterface;
  current: AnalyticsPeriodInterface;
  previous: AnalyticsPeriodInterface;
  search: SearchSummaryInterface;
  demand: {
    byCity: DemandBreakdownRowInterface[];
    byVenue: DemandBreakdownRowInterface[];
    byCategory: DemandBreakdownRowInterface[];
    byEvent: DemandBreakdownRowInterface[];
  };
  office?: {
    byMerchant: MerchantActivityInterface[];
    lowResultSearches: LowResultSearchInterface[];
  };
}
