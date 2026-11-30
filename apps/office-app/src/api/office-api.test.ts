import { afterEach, describe, expect, it, vi } from 'vitest';
import { listModeratedEvents } from './office-api';
import { updateTicketFee } from './ticket-fees-api';

function stubFetch() {
  const fetchMock = vi.fn().mockImplementation(async () => new Response('[]', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('office API', () => {
  it.each([
    [null, 'http://localhost:3002/events?limit=100&offset=0'],
    ['pending', 'http://localhost:3002/events?limit=100&offset=0&status=pending'],
    ['quotes', 'http://localhost:3002/events?limit=100&offset=0&quoteRequests=true'],
  ] as const)('filters the moderation queue by %s', async (filter, url) => {
    const fetchMock = stubFetch();
    await listModeratedEvents('office-token', filter);
    expect(fetchMock.mock.calls[0][0]).toBe(url);
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: 'Bearer office-token' });
  });

  it('saves a fee with PUT and clears it with DELETE', async () => {
    const fetchMock = stubFetch();
    await updateTicketFee('events', 'event/1', 'office-token', { currency: 'RON', perTicketMinor: 350 });
    await updateTicketFee('organizers', 'merchant-1', 'office-token', null);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3002/billing/events/event%2F1/fee');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'PUT', body: '{"currency":"RON","perTicketMinor":350}' });
    expect(fetchMock.mock.calls[1][0]).toBe('http://localhost:3002/billing/organizers/merchant-1/fee');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'DELETE' });
  });
});
