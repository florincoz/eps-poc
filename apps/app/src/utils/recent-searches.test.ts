import { describe, expect, it } from 'vitest';
import { forgetRecentSearches, readRecentSearches, rememberRecentSearch } from './recent-searches';

describe('recent searches', () => {
  it('keeps the newest four searches without duplicates', () => {
    ['jazz', 'wine tasting', 'techno', 'Jazz', 'kids', 'rooftop'].forEach(rememberRecentSearch);
    expect(readRecentSearches()).toEqual(['rooftop', 'kids', 'Jazz', 'techno']);
  });

  it('ignores corrupted storage and can be cleared', () => {
    localStorage.setItem('eventcore.recent-searches', '{not json');
    expect(readRecentSearches()).toEqual([]);
    rememberRecentSearch('jazz');
    forgetRecentSearches();
    expect(readRecentSearches()).toEqual([]);
  });
});
