export interface DemandSegmentInterface {
  dimension: 'city' | 'category' | 'cityCategory';
  city: string | null;
  category: string | null;
  weeklySearches: number[];
  estimatedSearches: { lower: number; estimated: number; upper: number };
}
