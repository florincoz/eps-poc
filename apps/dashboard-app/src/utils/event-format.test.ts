import { describe, expect, it } from 'vitest';
import { merchantEvent } from '../test-support/merchant-event-fixture';
import { describePlace, formatEventDate, isUpcoming } from './event-format';

describe('event formatting', () => {
  it('describes in-person, hybrid and online events', () => {
    expect(describePlace(merchantEvent())).toBe('Mansarda Club · Bucharest');
    expect(describePlace(merchantEvent({ onlineUrl: 'https://stream.example.test' }))).toBe('Mansarda Club · Bucharest + online');
    expect(describePlace(merchantEvent({ venueName: null, city: null, onlineUrl: 'https://stream.example.test' }))).toBe('Online');
    expect(describePlace(merchantEvent({ venueName: null, city: null }))).toBe('Location to be announced');
  });

  it('treats an event as upcoming until it ends', () => {
    const event = merchantEvent();
    expect(isUpcoming(event, Date.parse('2026-12-05T20:00:00Z'))).toBe(true);
    expect(isUpcoming(event, Date.parse('2026-12-05T22:00:00Z'))).toBe(false);
  });

  it('shows the date in the event’s own time zone and survives a bad zone', () => {
    expect(formatEventDate(merchantEvent())).toMatch(/9:00\s?PM/);
    expect(() => formatEventDate(merchantEvent({ timeZone: 'Mars/Olympus' }))).not.toThrow();
  });
});
