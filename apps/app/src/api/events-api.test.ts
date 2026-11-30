import { afterEach, describe, expect, it, vi } from 'vitest';
import { likeEvent, listPublishedEvents, updateAttendance } from './events-api';

function stubFetch() {
  const fetchMock = vi.fn().mockImplementation(async () => new Response('[]', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('events API', () => {
  it('lists events with the search query first, then paging', async () => {
    const fetchMock = stubFetch();
    await listPublishedEvents({ query: 'jazz & wine', limit: 20, offset: 0 });
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/events?q=jazz+%26+wine&limit=20&offset=0');
  });

  it('browses without a query parameter', async () => {
    const fetchMock = stubFetch();
    await listPublishedEvents({ limit: 100, offset: 40 });
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/events?limit=100&offset=40');
  });

  it('sends reservations and likes to the event routes', async () => {
    const fetchMock = stubFetch();
    await updateAttendance('event-1', 'attending', 'token');
    await likeEvent('event-1', 'token');
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/events/event-1/attendance');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'PUT', body: '{"status":"attending"}' });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PUT' });
  });
});
