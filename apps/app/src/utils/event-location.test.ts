import { describe, expect, it } from 'vitest';
import { eventSummary } from '../test-support/event-fixture';
import { describeAddressLines, describePlace, isOnlineOnly, mapSearchUrl } from './event-location';

describe('event location', () => {
  it('describes a physical venue with its city', () => {
    expect(describePlace(eventSummary())).toBe('Mansarda Club · Bucharest');
  });

  it('recognises online-only events', () => {
    const online = eventSummary({ venueName: null, address: null, city: null, onlineUrl: 'https://meet.example/x' });
    expect(isOnlineOnly(online)).toBe(true);
    expect(describePlace(online)).toBe('Online');
  });

  it('has no map link when there is nothing to search for', () => {
    expect(mapSearchUrl(eventSummary({ venueName: null, address: null, city: null, countryCode: null }))).toBeNull();
  });

  it('falls back to the country, then to an announcement', () => {
    expect(describePlace(eventSummary({ venueName: null, city: null }))).toMatch(/Romania/);
    expect(describePlace(eventSummary({ venueName: null, city: null, countryCode: null }))).toBe(
      'Location to be announced',
    );
  });

  it('lists address lines and builds a map search link', () => {
    const event = eventSummary({ postalCode: '030167' });
    expect(describeAddressLines(event)).toEqual(['Strada Covaci 14', '030167 Bucharest', 'Romania']);
    expect(mapSearchUrl(event)).toContain(encodeURIComponent('Mansarda Club'));
  });
});
