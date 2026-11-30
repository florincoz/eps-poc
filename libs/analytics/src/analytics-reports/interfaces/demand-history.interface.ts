export interface DemandHistoryInterface {
  dimension: 'city' | 'category' | 'cityCategory';
  city: string | null;
  category: string | null;
  latest: number;
  previous: number;
  earlier: number;
  oldest: number;
}
