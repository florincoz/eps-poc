import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, describeError, requestJson } from './api-client';

function respondWith(status: number, body?: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('requestJson', () => {
  it('sends JSON with the bearer token and returns the parsed body', async () => {
    const fetchMock = respondWith(200, { ok: true });
    await expect(requestJson('/auth/profile', { method: 'PATCH', body: { displayName: 'Ana' }, accessToken: 'token' })).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:3000/auth/profile');
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe('{"displayName":"Ana"}');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer token', 'Content-Type': 'application/json' });
  });

  it('returns undefined for empty responses such as 204', async () => {
    respondWith(204);
    await expect(requestJson('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('turns API validation messages into one readable error', async () => {
    respondWith(400, { message: ['password must be longer', 'email must be an email'] });
    await expect(requestJson('/auth/register')).rejects.toMatchObject({
      status: 400,
      message: 'Password must be longer. email must be an email',
    });
  });

  it('uses a friendly message when rate limited', async () => {
    respondWith(429, { message: 'ThrottlerException' });
    await expect(requestJson('/auth/login')).rejects.toMatchObject({ status: 429, message: expect.stringMatching(/too many attempts/i) });
  });

  it('reports network failures as status 0 but lets aborts through', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const failure = await requestJson('/events').catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(0);

    const abort = new DOMException('Aborted', 'AbortError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));
    await expect(requestJson('/events')).rejects.toBe(abort);
  });

  it('describes unknown errors generically', () => {
    expect(describeError('boom')).toMatch(/something went wrong/i);
    expect(describeError(new Error('Specific'))).toBe('Specific');
  });
});
