import { describe, expect, it } from 'vitest';
import { eventSummary } from '../test-support/event-fixture';
import { describeTiming, formatDateBadge, formatEventSchedule, hasEnded } from './event-dates';

const startsAt = Date.parse('2026-12-05T19:00:00.000Z');
const hour = 3_600_000;
const day = 24 * hour;

describe('event dates', () => {
  it('describes when an event happens relative to now', () => {
    const event = eventSummary();
    expect(describeTiming(event, startsAt + hour)).toBe('Happening now');
    expect(describeTiming(event, startsAt + 5 * hour)).toBe('Ended');
    expect(describeTiming(event, startsAt - 2 * hour)).toBe('Today');
    expect(describeTiming(event, startsAt - day)).toBe('Tomorrow');
    expect(describeTiming(event, startsAt - 4 * day)).toBe('In 4 days');
    expect(describeTiming(event, startsAt - 14 * day)).toBe('In 2 weeks');
    expect(describeTiming(event, startsAt - 90 * day)).toBe('In 3 months');
  });

  it('treats an event without an end time as lasting three hours', () => {
    const event = eventSummary({ endsAt: null });
    expect(hasEnded(event, startsAt + 2 * hour)).toBe(false);
    expect(hasEnded(event, startsAt + 4 * hour)).toBe(true);
  });

  it('formats the schedule in the event time zone', () => {
    const schedule = formatEventSchedule(eventSummary(), 'Europe/Bucharest');
    expect(schedule.day).toMatch(/Saturday/);
    expect(schedule.time).toMatch(/9:00\s?PM.*11:30\s?PM/);
  });

  it('shows the end day when an event runs past midnight', () => {
    const event = eventSummary({ endsAt: '2026-12-06T02:00:00.000Z' });
    expect(formatEventSchedule(event, 'Europe/Bucharest').time).toMatch(/Dec 6/);
  });

  it('builds the date badge in the event time zone', () => {
    const lateNight = eventSummary({ startsAt: '2026-12-05T23:30:00.000Z' });
    expect(formatDateBadge(lateNight).day).toBe('6');
  });
});
