import { hashPassword } from '@eps-nibiru/common';
import { ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerAccountsService } from '../../../../apps/api/src/endpoints/auth/customer-accounts/customer-accounts.service';

const customer = {
  id: '6f1c2d7e-8a51-4c1e-9f0a-3b2c1d4e5f60',
  email: 'ana@example.test',
  displayName: 'Ana',
  sessionVersion: 1,
  createdAt: new Date('2026-11-01T10:00:00Z'),
  updatedAt: new Date('2026-11-01T10:00:00Z'),
};

const registration = { email: 'ana@example.test', password: 'a-long-test-password', displayName: 'Ana', eventId: 'event-1' };

function createService() {
  const customers = { createForPublishedEvent: vi.fn(), findForLogin: vi.fn() };
  const logins = { recordAttempt: vi.fn() };
  const sessions = { assertConfigured: vi.fn(), issue: vi.fn(() => ({ accessToken: 'token', tokenType: 'Bearer', expiresIn: 7200 })) };
  const service = new CustomerAccountsService(customers as never, logins as never, {} as never, sessions as never);
  return { service, customers, logins, sessions };
}

let setup: ReturnType<typeof createService>;

beforeEach(() => {
  setup = createService();
});

describe('CustomerAccountsService', () => {
  it('registers a guest for a published event and signs them in', async () => {
    setup.customers.createForPublishedEvent.mockResolvedValue({ ...customer, passwordHash: 'stored' });
    const result = await setup.service.register(registration as never);
    expect(result).toMatchObject({ accessToken: 'token', profile: { id: customer.id, displayName: 'Ana' } });
    expect(result.profile).not.toHaveProperty('passwordHash');
    const [account, eventId] = setup.customers.createForPublishedEvent.mock.calls[0];
    expect(eventId).toBe('event-1');
    expect(account.passwordHash).toMatch(/^pbkdf2_sha256\$/);
  });

  it('reports a taken email as a conflict', async () => {
    const duplicate = new QueryFailedError('INSERT', [], Object.assign(new Error('duplicate key'), { code: '23505' }));
    setup.customers.createForPublishedEvent.mockRejectedValue(duplicate);
    await expect(setup.service.register(registration as never)).rejects.toThrow(ConflictException);
  });

  it('rejects registration for an event that is not published', async () => {
    setup.customers.createForPublishedEvent.mockResolvedValue(null);
    await expect(setup.service.register(registration as never)).rejects.toThrow(NotFoundException);
  });

  it('signs in with the right password and records the attempt', async () => {
    setup.customers.findForLogin.mockResolvedValue({ ...customer, passwordHash: await hashPassword('a-long-test-password') });
    const result = await setup.service.login({ email: customer.email, password: 'a-long-test-password' }, '127.0.0.1');
    expect(result.profile.email).toBe(customer.email);
    expect(setup.logins.recordAttempt).toHaveBeenCalledWith(customer.id, {
      email: customer.email,
      succeeded: true,
      ipAddress: '127.0.0.1',
    });
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    setup.customers.findForLogin.mockResolvedValue({ ...customer, passwordHash: await hashPassword('a-long-test-password') });
    await expect(setup.service.login({ email: customer.email, password: 'wrong-password' })).rejects.toThrow('Invalid email or password');
    setup.customers.findForLogin.mockResolvedValue(null);
    await expect(setup.service.login({ email: 'nobody@example.test', password: 'whatever' })).rejects.toThrow(UnauthorizedException);
    expect(setup.logins.recordAttempt).toHaveBeenLastCalledWith(null, expect.objectContaining({ succeeded: false }));
  });
});
