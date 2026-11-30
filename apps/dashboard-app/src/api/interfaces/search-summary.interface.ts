import type { SearchInterestInterface } from './search-interest.interface';

export interface SearchSummaryInterface {
  searches: number;
  results?: number;
  noResults?: number;
  fewResults?: number;
  topInterests: SearchInterestInterface[];
}
