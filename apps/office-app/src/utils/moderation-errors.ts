import { ApiError, describeError } from '../api/api-client';

export function describeModerationError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) {
      return 'Your office role does not include this permission. Ask an administrator for access.';
    }
    if (error.status === 409) {
      return 'Only pending events submitted by organizers can be approved.';
    }
    if (error.status === 404) {
      return 'This event no longer exists or was already removed.';
    }
  }
  return describeError(error);
}
