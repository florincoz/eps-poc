import { requestJson } from './api-client';
import type { AttendanceInterface, AttendanceStatus } from './interfaces/attendance.interface';
import type { EventDetailsInterface } from './interfaces/event-details.interface';
import type { EventPageRequestInterface } from './interfaces/event-page-request.interface';
import type { EventSummaryInterface } from './interfaces/event-summary.interface';

export function listPublishedEvents({ query, limit, offset, signal }: EventPageRequestInterface) {
  const parameters = new URLSearchParams();
  if (query) {
    parameters.set('q', query);
  }
  parameters.set('limit', String(limit));
  parameters.set('offset', String(offset));
  return requestJson<EventSummaryInterface[]>(`/events?${parameters}`, { signal });
}

export function getPublishedEvent(eventId: string, signal?: AbortSignal) {
  return requestJson<EventDetailsInterface>(`/events/${encodeURIComponent(eventId)}`, { signal });
}

export function getAttendance(eventId: string, accessToken: string) {
  return requestJson<AttendanceInterface>(`/events/${encodeURIComponent(eventId)}/attendance`, {
    accessToken,
  });
}

export function updateAttendance(eventId: string, status: AttendanceStatus, accessToken: string) {
  return requestJson<AttendanceInterface>(`/events/${encodeURIComponent(eventId)}/attendance`, {
    method: 'PUT',
    body: { status },
    accessToken,
  });
}

export function likeEvent(eventId: string, accessToken: string) {
  return requestJson<void>(`/events/${encodeURIComponent(eventId)}/like`, {
    method: 'PUT',
    accessToken,
  });
}

export function unlikeEvent(eventId: string, accessToken: string) {
  return requestJson<void>(`/events/${encodeURIComponent(eventId)}/like`, {
    method: 'DELETE',
    accessToken,
  });
}
