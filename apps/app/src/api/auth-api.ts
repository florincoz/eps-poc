import { requestJson } from './api-client';
import type { AccountProfileInterface } from './interfaces/account-profile.interface';
import type { AuthSessionInterface } from './interfaces/auth-session.interface';
import type { EventInterface } from './interfaces/event.interface';
import type { RegistrationRequestInterface } from './interfaces/registration-request.interface';

export function signInCustomer(email: string, password: string) {
  return requestJson<AuthSessionInterface>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function registerCustomer(registration: RegistrationRequestInterface) {
  return requestJson<AuthSessionInterface>('/auth/register', {
    method: 'POST',
    body: registration,
  });
}

export function getProfile(accessToken: string) {
  return requestJson<AccountProfileInterface>('/auth/profile', { accessToken });
}

export function updateDisplayName(displayName: string, accessToken: string) {
  return requestJson<AccountProfileInterface>('/auth/profile', {
    method: 'PATCH',
    body: { displayName },
    accessToken,
  });
}

export function listAssignedEvents(accessToken: string, limit = 100, offset = 0) {
  return requestJson<EventInterface[]>(`/auth/profile/events?limit=${limit}&offset=${offset}`, {
    accessToken,
  });
}

export function changePassword(currentPassword: string, newPassword: string, accessToken: string) {
  return requestJson<void>('/auth/password', {
    method: 'PATCH',
    body: { currentPassword, newPassword },
    accessToken,
  });
}

export function signOutCustomer(accessToken: string) {
  return requestJson<void>('/auth/logout', { method: 'POST', accessToken });
}
