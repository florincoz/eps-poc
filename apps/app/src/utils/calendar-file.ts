import type { EventInterface } from '../api/interfaces/event.interface';
import { describeAddressLines } from './event-location';

function toCalendarTimestamp(isoDate: string): string {
  return new Date(isoDate).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeCalendarText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
}

export function downloadCalendarFile(event: EventInterface, pageUrl: string) {
  const endsAt =
    event.endsAt ?? new Date(new Date(event.startsAt).getTime() + 2 * 3_600_000).toISOString();
  const location = event.onlineUrl ?? [event.venueName, ...describeAddressLines(event)].join(', ');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EventCore//Events//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@eventcore`,
    `DTSTAMP:${toCalendarTimestamp(new Date().toISOString())}`,
    `DTSTART:${toCalendarTimestamp(event.startsAt)}`,
    `DTEND:${toCalendarTimestamp(endsAt)}`,
    `SUMMARY:${escapeCalendarText(event.name)}`,
    `DESCRIPTION:${escapeCalendarText(`${event.description ?? ''}\n\n${pageUrl}`.trim())}`,
    `LOCATION:${escapeCalendarText(location)}`,
    `URL:${pageUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const file = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `${event.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'event'}.ics`;
  link.click();
  URL.revokeObjectURL(link.href);
}
