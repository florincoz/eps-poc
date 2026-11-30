import type { ActionCardInterface } from './action-card.interface';
import type { AnalyticsReportStateInterface } from './analytics-report-state.interface';
import type { DemandSegmentInterface } from './demand-segment.interface';
import type { InterestGroupInterface } from './interest-group.interface';
import type { ReservationForecastInterface } from './reservation-forecast.interface';
import type { SupplyGapInterface } from './supply-gap.interface';

export interface AnalyticsInsightsInterface extends AnalyticsReportStateInterface {
  forecasts: ReservationForecastInterface[];
  demandOutlook: {
    status: 'estimated' | 'insufficient_history';
    range: { from: string; to: string };
    segments: DemandSegmentInterface[];
  };
  source: 'ai' | 'rules';
  interestGroups: InterestGroupInterface[];
  actionCards: ActionCardInterface[];
  office?: {
    supplyGaps: SupplyGapInterface[];
    supplyWindow: { from: string; to: string };
  };
}
