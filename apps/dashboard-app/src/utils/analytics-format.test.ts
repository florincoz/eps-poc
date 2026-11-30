import { describe, expect, it } from 'vitest';
import { analyticsRange, describeChange, formatCount, formatRange, formatRate, ratio, titleCase } from './analytics-format';

describe('analytics formatting', () => {
  it('formats counts and abbreviates large ones', () => {
    expect(formatCount(1234)).toBe('1,234');
    expect(formatCount(12_500)).toBe('12.5K');
  });

  it('formats rates with one decimal below 10%', () => {
    expect(formatRate(0.042)).toBe('4.2%');
    expect(formatRate(0.375)).toBe('38%');
    expect(formatRate(0)).toBe('0%');
    expect(formatRate(null)).toBe('—');
  });

  it('avoids dividing by zero', () => {
    expect(ratio(3, 4)).toBe(0.75);
    expect(ratio(3, 0)).toBeNull();
  });

  it('describes period-over-period change', () => {
    expect(describeChange(150, 100)).toEqual({ label: '+50%', direction: 'up' });
    expect(describeChange(95, 100)).toEqual({ label: '−5.0%', direction: 'down' });
    expect(describeChange(5, 0)).toEqual({ label: 'New', direction: 'up' });
    expect(describeChange(0, 0)).toEqual({ label: 'No change', direction: 'flat' });
    expect(describeChange(1000, 1001)).toEqual({ label: '0%', direction: 'flat' });
  });

  it('builds a window that ends tomorrow and shows its last included day', () => {
    const { from, to } = analyticsRange(30);
    expect((Date.parse(to) - Date.parse(from)) / 86_400_000).toBe(30);
    expect(formatRange('2026-11-01', '2026-12-01')).toBe('Nov 1 – Nov 30');
  });

  it('title-cases names, including hyphenated ones', () => {
    expect(titleCase('cluj-napoca')).toBe('Cluj-Napoca');
    expect(titleCase(null)).toBe('Unknown');
  });
});
