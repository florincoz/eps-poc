export interface ForecastTargetInterface {
  eventId: string;
  name: string;
  merchantId: string | null;
  city: string | null;
  category: string | null;
  startsAt: Date;
  capacity: number | null;
  confirmedRsvps: number;
  observedFrom: Date;
  recentNetRsvps: number;
  status: string;
}
