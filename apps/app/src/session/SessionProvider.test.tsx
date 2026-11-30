import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-client';
import { getProfile, listAssignedEvents, signInCustomer, signOutCustomer } from '../api/auth-api';
import { eventSummary } from '../test-support/event-fixture';
import { signedInSession } from '../test-support/session-stub';
import { SessionProvider, useSession } from './SessionProvider';

vi.mock('../api/auth-api', () => ({
  changePassword: vi.fn(),
  getProfile: vi.fn(),
  listAssignedEvents: vi.fn(),
  registerCustomer: vi.fn(),
  signInCustomer: vi.fn(),
  signOutCustomer: vi.fn(),
  updateDisplayName: vi.fn(),
}));
vi.mock('./AuthDialog', () => ({ AuthDialog: () => null }));

const storageKey = 'eventcore.customer-session';
const wrapper = ({ children }: { children: ReactNode }) => <SessionProvider>{children}</SessionProvider>;

beforeEach(() => {
  vi.mocked(getProfile).mockResolvedValue(signedInSession.profile);
  vi.mocked(listAssignedEvents).mockResolvedValue([eventSummary()]);
  vi.mocked(signOutCustomer).mockResolvedValue(undefined);
});

describe('SessionProvider', () => {
  it('signs in, stores the session and loads the guest list', async () => {
    vi.mocked(signInCustomer).mockResolvedValue({ ...signedInSession, tokenType: 'Bearer', expiresIn: 3600 } as never);
    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.session).toBeNull();

    let profile;
    await act(async () => {
      profile = await result.current.signIn('ana@example.test', 'a-long-test-password');
    });
    expect(profile).toEqual(signedInSession.profile);
    expect(JSON.parse(localStorage.getItem(storageKey) ?? 'null')).toEqual(signedInSession);
    await waitFor(() => expect(result.current.assignedEventIds?.has('event-1')).toBe(true));
  });

  it('restores a stored session and drops it if the token was revoked', async () => {
    localStorage.setItem(storageKey, JSON.stringify(signedInSession));
    vi.mocked(getProfile).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.session?.profile.displayName).toBe('Ana');
    await waitFor(() => expect(result.current.session).toBeNull());
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('ends the session only on 401 errors from protected calls', async () => {
    localStorage.setItem(storageKey, JSON.stringify(signedInSession));
    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.handleProtectedError(new ApiError(500, 'Server error'))).toBe(false);
    expect(result.current.session).not.toBeNull();

    let handled = false;
    act(() => {
      handled = result.current.handleProtectedError(new ApiError(401, 'Unauthorized'));
    });
    expect(handled).toBe(true);
    expect(result.current.session).toBeNull();
  });

  it('signs out even if the server call fails', async () => {
    localStorage.setItem(storageKey, JSON.stringify(signedInSession));
    vi.mocked(signOutCustomer).mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useSession(), { wrapper });
    await act(() => result.current.signOut());
    expect(signOutCustomer).toHaveBeenCalledWith('test-token');
    expect(result.current.session).toBeNull();
    expect(result.current.likeStates).toEqual({});
  });
});
