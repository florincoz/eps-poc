import { requestJson } from './api-client';
import type { AccountProfileInterface } from './interfaces/account-profile.interface';
import type { AuthSessionInterface } from './interfaces/auth-session.interface';
import type { ModeratedEventDetailsInterface } from './interfaces/moderated-event-details.interface';
import type { EventStatus, ModeratedEventInterface } from './interfaces/moderated-event.interface';

const eventPath = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;

export function signInOfficeUser(email: string, password: string) {
  return requestJson<AuthSessionInterface>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function getOfficeProfile(accessToken: string) {
  return requestJson<AccountProfileInterface>('/auth/profile', { accessToken });
}

export function signOutOfficeUser(accessToken: string) {
  return requestJson<void>('/auth/logout', { method: 'POST', accessToken });
}

export function listModeratedEvents(
  accessToken: string,
  filter: EventStatus | 'quotes' | null,
  limit = 100,
  offset = 0,
) {
  const parameters = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (filter === 'quotes') {
    parameters.set('quoteRequests', 'true');
  } else if (filter) {
    parameters.set('status', filter);
  }
  return requestJson<ModeratedEventInterface[]>(`/events?${parameters}`, { accessToken });
}

export function getModeratedEvent(eventId: string, accessToken: string) {
  return requestJson<ModeratedEventDetailsInterface>(eventPath(eventId), { accessToken });
}

export function approveEvent(eventId: string, accessToken: string) {
  return requestJson<void>(`${eventPath(eventId)}/approve`, { method: 'POST', accessToken });
}

export function removeEvent(eventId: string, accessToken: string) {
  return requestJson<void>(eventPath(eventId), { method: 'DELETE', accessToken });
}
