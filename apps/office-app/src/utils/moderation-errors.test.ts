import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/api-client';
import { describeModerationError } from './moderation-errors';

describe('describeModerationError', () => {
  it.each([
    [403, 'Your office role does not include this permission. Ask an administrator for access.'],
    [409, 'Only pending events submitted by organizers can be approved.'],
    [404, 'This event no longer exists or was already removed.'],
  ])('explains a %i response', (status, message) => {
    expect(describeModerationError(new ApiError(status, 'raw'))).toBe(message);
  });

  it('falls back to the API message for anything else', () => {
    expect(describeModerationError(new ApiError(500, 'Database unavailable'))).toBe('Database unavailable');
  });
});
