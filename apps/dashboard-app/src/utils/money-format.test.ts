import { describe, expect, it } from 'vitest';
import { formatMoney, minorToMajor } from './money-format';

describe('money formatting', () => {
  it('converts minor units using the currency’s decimals', () => {
    expect(minorToMajor('12345', 'RON')).toBe(123.45);
    expect(minorToMajor(500, 'JPY')).toBe(500);
  });

  it('drops decimals from whole amounts and keeps them otherwise', () => {
    expect(formatMoney('250000', 'RON')).toMatch(/2,500(?![.,]\d)/);
    expect(formatMoney('12345', 'EUR')).toMatch(/123\.45/);
  });

  it('abbreviates large amounts in compact mode', () => {
    expect(formatMoney('125000000', 'RON', { compact: true })).toMatch(/1\.3M/);
  });

  it('still shows an amount for an unknown currency code', () => {
    expect(formatMoney('1000', 'NOT-A-CURRENCY')).toBe('10.00 NOT-A-CURRENCY');
  });
});
