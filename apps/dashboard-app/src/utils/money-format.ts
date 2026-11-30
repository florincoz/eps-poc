const fractionDigitsCache = new Map<string, number>();

function fractionDigits(currency: string): number {
  let digits = fractionDigitsCache.get(currency);
  if (digits === undefined) {
    try {
      digits = new Intl.NumberFormat(undefined, { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2;
    } catch {
      digits = 2;
    }
    fractionDigitsCache.set(currency, digits);
  }
  return digits;
}

export function minorToMajor(minor: string | number, currency: string): number {
  return Number(minor) / 10 ** fractionDigits(currency);
}

export function formatMoney(minor: string | number, currency: string, options: { compact?: boolean } = {}): string {
  const amount = minorToMajor(minor, currency);
  const isWhole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: options.compact && Math.abs(amount) >= 10_000 ? 'compact' : 'standard',
      minimumFractionDigits: isWhole ? 0 : undefined,
      maximumFractionDigits: options.compact ? 1 : isWhole ? 0 : fractionDigits(currency),
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function formatMajorMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: Math.abs(amount) >= 10_000 ? 'compact' : 'standard',
      maximumFractionDigits: Math.abs(amount) >= 10_000 ? 1 : 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
}
