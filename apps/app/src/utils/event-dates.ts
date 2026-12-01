import type { EventInterface } from '../api/interfaces/event.interface';

const millisecondsPerDay = 86_400_000;

function safeTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}

function formatInZone(date: Date, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: safeTimeZone(timeZone) }).format(
    date,
  );
}

function dayKey(date: Date, timeZone: string) {
  return formatInZone(date, timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function formatDateBadge(event: EventInterface) {
  const startsAt = new Date(event.startsAt);
  return {
    month: formatInZone(startsAt, event.timeZone, { month: 'short' }),
    day: formatInZone(startsAt, event.timeZone, { day: 'numeric' }),
    weekday: formatInZone(startsAt, event.timeZone, { weekday: 'short' }),
  };
}

export function formatShortSchedule(event: EventInterface) {
  const startsAt = new Date(event.startsAt);
  return formatInZone(startsAt, event.timeZone, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatEventSchedule(event: EventInterface, timeZone = event.timeZone) {
  const startsAt = new Date(event.startsAt);
  const day = formatInZone(startsAt, timeZone, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const startTime = formatInZone(startsAt, timeZone, { hour: 'numeric', minute: '2-digit' });
  if (!event.endsAt) {
    return { day, time: startTime };
  }
  const endsAt = new Date(event.endsAt);
  const endTime = formatInZone(endsAt, timeZone, { hour: 'numeric', minute: '2-digit' });
  if (dayKey(startsAt, timeZone) === dayKey(endsAt, timeZone)) {
    return { day, time: `${startTime} – ${endTime}` };
  }
  const endDay = formatInZone(endsAt, timeZone, { month: 'short', day: 'numeric' });
  return { day, time: `${startTime} – ${endDay}, ${endTime}` };
}

export function formatTimeZoneLabel(event: EventInterface) {
  const zoneName =
    new Intl.DateTimeFormat(undefined, {
      timeZone: safeTimeZone(event.timeZone),
      timeZoneName: 'short',
    })
      .formatToParts(new Date(event.startsAt))
      .find((part) => part.type === 'timeZoneName')?.value ?? event.timeZone;
  return `${event.timeZone.replace(/_/g, ' ')} · ${zoneName}`;
}

export function viewerTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function formatViewerTimeIfDifferent(event: EventInterface): string | null {
  const viewerZone = viewerTimeZone();
  const startsAt = new Date(event.startsAt);
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  };
  const eventTime = formatInZone(startsAt, event.timeZone, options);
  const viewerTime = formatInZone(startsAt, viewerZone, options);
  return eventTime === viewerTime ? null : viewerTime;
}

export function describeTiming(event: EventInterface, now = Date.now()): string {
  const startsAt = new Date(event.startsAt).getTime();
  const endsAt = eventEndTime(event);
  if (now >= startsAt && now < endsAt) {
    return 'Happening now';
  }
  if (now >= endsAt) {
    return 'Ended';
  }
  const days = Math.round(
    (Date.parse(dayKeyIso(startsAt, event.timeZone)) - Date.parse(dayKeyIso(now, event.timeZone))) /
      millisecondsPerDay,
  );
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return `In ${days} days`;
  if (days < 30) return `In ${Math.round(days / 7)} week${Math.round(days / 7) === 1 ? '' : 's'}`;
  const months = Math.round(days / 30);
  return `In ${months} month${months === 1 ? '' : 's'}`;
}

function dayKeyIso(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTimeZone(timeZone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp));
  return `${parts}T00:00:00Z`;
}

export function hasEnded(event: EventInterface, now = Date.now()): boolean {
  return now >= eventEndTime(event);
}

function eventEndTime(event: EventInterface): number {
  return event.endsAt ? Date.parse(event.endsAt) : Date.parse(event.startsAt) + 3 * 3_600_000;
}

export function formatMemberSince(isoDate: string) {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(isoDate),
  );
}
