import type { ModeratedEventInterface } from '../api/interfaces/moderated-event.interface';

function safeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}

export function formatEventDate(event: ModeratedEventInterface): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: safeZone(event.timeZone),
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(event.startsAt));
}

export function formatDateTime(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(isoDate));
}

export function describePlace(event: ModeratedEventInterface): string {
  const place = [event.venueName, event.city].filter(Boolean).join(' · ');
  if (place) {
    return event.onlineUrl ? `${place} + online` : place;
  }
  return event.onlineUrl ? 'Online' : 'Location to be announced';
}

export function isUpcoming(event: ModeratedEventInterface, now = Date.now()): boolean {
  return new Date(event.endsAt ?? event.startsAt).getTime() > now;
}

export const statusLabels: Record<ModeratedEventInterface['status'], string> = {
  draft: 'Draft',
  pending: 'Pending review',
  published: 'Live',
  cancelled: 'Cancelled',
};
