export type ForecastStatus = 'estimated' | 'insufficient_history' | 'not_upcoming';
export type CapacitySignal = 'likely_to_fill' | 'likely_to_fall_short' | 'uncertain';

export interface ReservationForecastInterface {
  eventId: string;
  name: string;
  startsAt: string;
  capacity: number | null;
  city: string | null;
  category: string | null;
  confirmedRsvps: number;
  status: ForecastStatus;
  estimatedRsvps?: { lower: number; estimated: number; upper: number };
  capacitySignal?: CapacitySignal | null;
  method?: 'blended' | 'baseline';
  comparableEvents?: number;
  daysOfPace?: number;
  validation?: {
    cutoffs: number;
    baselineMeanAbsoluteError: number;
    blendedMeanAbsoluteError: number;
  };
}
