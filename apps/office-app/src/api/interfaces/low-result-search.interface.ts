export interface LowResultSearchInterface {
  term: string;
  city: string | null;
  category: string | null;
  searches: number;
  noResults: number;
  fewResults: number;
}
