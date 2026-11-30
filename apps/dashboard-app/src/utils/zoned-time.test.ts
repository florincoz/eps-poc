import { describe, expect, it } from 'vitest';
import { availableTimeZones, fromZonedInputValue, toZonedInputValue } from './zoned-time';

describe('zoned time inputs', () => {
  it('shows an instant as wall-clock time in the event time zone', () => {
    expect(toZonedInputValue('2026-12-05T19:00:00.000Z', 'Europe/Bucharest')).toBe('2026-12-05T21:00');
    expect(toZonedInputValue('2026-07-10T17:00:00.000Z', 'Europe/Bucharest')).toBe('2026-07-10T20:00');
    expect(toZonedInputValue(null, 'Europe/Bucharest')).toBe('');
  });

  it('converts wall-clock time back to UTC, in winter and in summer time', () => {
    expect(fromZonedInputValue('2026-12-05T21:00', 'Europe/Bucharest')).toBe('2026-12-05T19:00:00.000Z');
    expect(fromZonedInputValue('2026-07-10T20:00', 'Europe/Bucharest')).toBe('2026-07-10T17:00:00.000Z');
    expect(fromZonedInputValue('2026-07-10T20:00', 'America/New_York')).toBe('2026-07-11T00:00:00.000Z');
  });

  it('round-trips the day the clocks change', () => {
    const local = '2026-10-25T12:30';
    expect(toZonedInputValue(fromZonedInputValue(local, 'Europe/Bucharest'), 'Europe/Bucharest')).toBe(local);
  });

  it('puts Bucharest first and lists each zone once', () => {
    const zones = availableTimeZones();
    expect(zones[0]).toBe('Europe/Bucharest');
    expect(new Set(zones).size).toBe(zones.length);
    expect(zones).toContain('UTC');
  });
});
