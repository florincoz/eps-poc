import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountProfile } from '../../../../libs/common/src/authentication/account-profile.utils';
import {
  authenticateBearerSession,
  issueBearerSession,
  requireSessionSecret,
} from '../../../../libs/common/src/authentication/bearer-session.utils';
import type { SessionAccountInterface } from '../../../../libs/common/src/authentication/interfaces/session-account.interface';

const settings = { secretVariable: 'UNIT_TEST_SESSION_SECRET', issuer: 'eps-test', audience: 'customers', expiresIn: 900 };

function account(overrides: Partial<SessionAccountInterface> = {}): SessionAccountInterface {
  return {
    id: randomUUID(),
    email: 'ana@example.test',
    displayName: 'Ana',
    sessionVersion: 1,
    createdAt: new Date('2026-11-01T10:00:00Z'),
    updatedAt: new Date('2026-11-01T10:00:00Z'),
    ...overrides,
  };
}

beforeEach(() => vi.stubEnv(settings.secretVariable, randomBytes(32).toString('base64')));
afterEach(() => vi.unstubAllEnvs());

describe('bearer sessions', () => {
  it('requires a strong base64 secret', () => {
    expect(requireSessionSecret(settings.secretVariable)).toHaveLength(32);
    vi.stubEnv(settings.secretVariable, 'too-short');
    expect(() => requireSessionSecret(settings.secretVariable)).toThrow(ServiceUnavailableException);
  });

  it('accepts a token it issued for the same active account', async () => {
    const customer = account();
    const { accessToken, tokenType } = issueBearerSession(customer, settings);
    expect(tokenType).toBe('Bearer');
    await expect(authenticateBearerSession(`Bearer ${accessToken}`, settings, async () => customer)).resolves.toBe(customer);
  });

  it('rejects missing headers, tampered tokens and other audiences', async () => {
    const customer = account();
    const { accessToken } = issueBearerSession(customer, settings);
    const load = async () => customer;
    await expect(authenticateBearerSession(undefined, settings, load)).rejects.toThrow(UnauthorizedException);
    await expect(authenticateBearerSession(`Bearer ${accessToken}x`, settings, load)).rejects.toThrow(UnauthorizedException);
    await expect(authenticateBearerSession(`Bearer ${accessToken}`, { ...settings, audience: 'merchants' }, load)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects tokens issued before the account signed out everywhere', async () => {
    const customer = account();
    const { accessToken } = issueBearerSession(customer, settings);
    await expect(
      authenticateBearerSession(`Bearer ${accessToken}`, settings, async () => ({ ...customer, sessionVersion: 2 })),
    ).rejects.toThrow('Invalid or expired session');
    await expect(authenticateBearerSession(`Bearer ${accessToken}`, settings, async () => null)).rejects.toThrow(UnauthorizedException);
  });

  it('exposes only public profile fields', () => {
    const profile = accountProfile({ ...account(), passwordHash: 'secret' } as SessionAccountInterface);
    expect(Object.keys(profile).sort()).toEqual(['createdAt', 'displayName', 'email', 'id', 'updatedAt']);
  });
});
