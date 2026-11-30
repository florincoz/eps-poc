function zoneParts(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(timestamp));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

function offsetMinutes(timestamp: number, timeZone: string): number {
  const parts = zoneParts(timestamp, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((asUtc - Math.floor(timestamp / 1000) * 1000) / 60_000);
}

export function toZonedInputValue(isoDate: string | null, timeZone: string): string {
  if (!isoDate) {
    return '';
  }
  const parts = zoneParts(new Date(isoDate).getTime(), timeZone);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function fromZonedInputValue(localValue: string, timeZone: string): string {
  const [datePart, timePart = '00:00'] = localValue.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const wallTimeAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = wallTimeAsUtc - offsetMinutes(wallTimeAsUtc, timeZone) * 60_000;
  const correctedOffset = offsetMinutes(timestamp, timeZone);
  timestamp = wallTimeAsUtc - correctedOffset * 60_000;
  return new Date(timestamp).toISOString();
}

export function availableTimeZones(): string[] {
  const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zones =
    typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('timeZone')
      : ['UTC', 'Europe/Bucharest', 'Europe/London', 'Europe/Berlin', 'America/New_York'];
  return [...new Set(['Europe/Bucharest', viewerZone, 'UTC', ...zones])];
}
