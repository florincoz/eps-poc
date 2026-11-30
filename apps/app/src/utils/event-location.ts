import type { EventInterface } from '../api/interfaces/event.interface';

const countryNames =
  typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(undefined, { type: 'region' })
    : null;

export function countryName(countryCode: string | null): string | null {
  if (!countryCode) {
    return null;
  }
  try {
    return countryNames?.of(countryCode.toUpperCase()) ?? countryCode;
  } catch {
    return countryCode;
  }
}

export function isOnlineOnly(event: EventInterface): boolean {
  return Boolean(event.onlineUrl) && !event.venueName && !event.address && !event.city;
}

export function describePlace(event: EventInterface): string {
  if (isOnlineOnly(event)) {
    return 'Online';
  }
  const parts = [event.venueName, event.city].filter(Boolean);
  if (parts.length > 0) {
    return parts.join(' · ');
  }
  return countryName(event.countryCode) ?? 'Location to be announced';
}

export function describeAddressLines(event: EventInterface): string[] {
  const cityLine = [event.postalCode, event.city].filter(Boolean).join(' ');
  return [event.address, cityLine, countryName(event.countryCode)].filter(
    (line): line is string => Boolean(line),
  );
}

export function mapSearchUrl(event: EventInterface): string | null {
  const query = [event.venueName, ...describeAddressLines(event)].filter(Boolean).join(', ');
  return query ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}` : null;
}
