import { describe, expect, it } from 'vitest';
import { eventSummary } from '../test-support/event-fixture';
import {
  findLiteralMatches,
  isMeaningfulWord,
  meaningfulQueryTerms,
  normalizeWord,
  splitQueryWords,
  termAppearsInText,
} from './query-terms';

describe('query terms', () => {
  it('drops stop words and short words from a description', () => {
    expect(meaningfulQueryTerms('Something family-friendly with live music in Bucharest')).toEqual([
      'family',
      'friendly',
      'live',
      'music',
      'bucharest',
    ]);
  });

  it('removes duplicates and diacritics', () => {
    expect(meaningfulQueryTerms('Brașov brasov wine')).toEqual(['brasov', 'wine']);
    expect(normalizeWord('Timișoara!')).toBe('timisoara');
  });

  it('keeps punctuation and spaces as separate pieces so a query can be re-rendered', () => {
    expect(splitQueryWords('jazz, wine').join('')).toBe('jazz, wine');
    expect(isMeaningfulWord('the')).toBe(false);
    expect(isMeaningfulWord('jazz')).toBe(true);
  });

  it('matches word stems so plural and singular forms count', () => {
    expect(termAppearsInText('concerts', 'a family concert in the park')).toBe(true);
    expect(termAppearsInText('techno', 'a family concert in the park')).toBe(false);
  });

  it('finds which query terms an event mentions literally', () => {
    const event = eventSummary({ name: 'Jazz in the Attic', description: 'Candlelit trio', city: 'Bucharest' });
    expect(findLiteralMatches(event, ['jazz', 'bucharest', 'mellow'])).toEqual(['jazz', 'bucharest']);
  });
});
