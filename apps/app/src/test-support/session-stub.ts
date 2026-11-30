import { vi } from 'vitest';
import type { SessionContextValueInterface } from '../session/interfaces/session-context-value.interface';

export const signedInSession = {
  accessToken: 'test-token',
  profile: {
    id: 'customer-1',
    displayName: 'Ana',
    email: 'ana@example.test',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
  },
};

export function sessionStub(overrides: Partial<SessionContextValueInterface> = {}): SessionContextValueInterface {
  return {
    session: null,
    assignedEventIds: null,
    likeStates: {},
    signIn: vi.fn(),
    register: vi.fn(),
    signOut: vi.fn(),
    saveDisplayName: vi.fn(),
    changePassword: vi.fn(),
    requestSignIn: vi.fn(),
    handleProtectedError: vi.fn().mockReturnValue(false),
    refreshAssignedEvents: vi.fn().mockResolvedValue(undefined),
    rememberLikeState: vi.fn(),
    ...overrides,
  };
}
