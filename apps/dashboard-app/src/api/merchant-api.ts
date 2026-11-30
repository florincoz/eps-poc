import { requestJson } from './api-client';
import type { AccountProfileInterface } from './interfaces/account-profile.interface';
import type { AuthSessionInterface } from './interfaces/auth-session.interface';
import type { EventAttendeeInterface } from './interfaces/event-attendee.interface';
import type { EventDraftInterface } from './interfaces/event-draft.interface';
import type { EventImageInterface } from './interfaces/event-image.interface';
import type { EventInputInterface } from './interfaces/event-input.interface';
import type { EventPlanningSuggestionsInterface } from './interfaces/event-planning-suggestions.interface';
import type { ImageInputInterface } from './interfaces/image-input.interface';
import type { MerchantEventDetailsInterface } from './interfaces/merchant-event-details.interface';
import type { MerchantEventInterface } from './interfaces/merchant-event.interface';

const eventPath = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;

export function signInMerchant(email: string, password: string) {
  return requestJson<AuthSessionInterface>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function registerMerchant(email: string, password: string, displayName: string) {
  return requestJson<AuthSessionInterface>('/auth/register', {
    method: 'POST',
    body: { email, password, displayName },
  });
}

export function getMerchantProfile(accessToken: string) {
  return requestJson<AccountProfileInterface>('/auth/profile', { accessToken });
}

export function updateMerchantDisplayName(displayName: string, accessToken: string) {
  return requestJson<AccountProfileInterface>('/auth/profile', {
    method: 'PATCH',
    body: { displayName },
    accessToken,
  });
}

export function signOutMerchant(accessToken: string) {
  return requestJson<void>('/auth/logout', { method: 'POST', accessToken });
}

export function listMerchantEvents(accessToken: string, limit = 100, offset = 0) {
  return requestJson<MerchantEventInterface[]>(`/events?limit=${limit}&offset=${offset}`, {
    accessToken,
  });
}

export function getMerchantEvent(eventId: string, accessToken: string) {
  return requestJson<MerchantEventDetailsInterface>(eventPath(eventId), { accessToken });
}

export function getEventPlanningSuggestions(accessToken: string, signal: AbortSignal) {
  return requestJson<EventPlanningSuggestionsInterface>('/events/planning-suggestions', { accessToken, signal });
}

export function draftMerchantEvent(description: string, timeZone: string, accessToken: string, signal: AbortSignal) {
  return requestJson<EventDraftInterface>('/events/draft', {
    method: 'POST',
    body: { description, timeZone },
    accessToken,
    signal,
  });
}

export function createMerchantEvent(input: EventInputInterface, accessToken: string) {
  return requestJson<MerchantEventInterface>('/events', {
    method: 'POST',
    body: input,
    accessToken,
  });
}

export function updateMerchantEvent(
  eventId: string,
  input: Partial<EventInputInterface>,
  accessToken: string,
) {
  return requestJson<void>(eventPath(eventId), { method: 'PATCH', body: input, accessToken });
}

export function deleteMerchantEvent(eventId: string, accessToken: string) {
  return requestJson<void>(eventPath(eventId), { method: 'DELETE', accessToken });
}

export function listEventAttendees(eventId: string, accessToken: string, limit = 100, offset = 0) {
  return requestJson<EventAttendeeInterface[]>(
    `${eventPath(eventId)}/attendees?limit=${limit}&offset=${offset}`,
    { accessToken },
  );
}

export function addEventImage(eventId: string, input: ImageInputInterface, accessToken: string) {
  return requestJson<EventImageInterface>(`${eventPath(eventId)}/images`, {
    method: 'POST',
    body: input,
    accessToken,
  });
}

export function updateEventImage(
  eventId: string,
  imageId: string,
  input: ImageInputInterface,
  accessToken: string,
) {
  return requestJson<void>(`${eventPath(eventId)}/images/${encodeURIComponent(imageId)}`, {
    method: 'PATCH',
    body: input,
    accessToken,
  });
}

export function deleteEventImage(eventId: string, imageId: string, accessToken: string) {
  return requestJson<void>(`${eventPath(eventId)}/images/${encodeURIComponent(imageId)}`, {
    method: 'DELETE',
    accessToken,
  });
}
