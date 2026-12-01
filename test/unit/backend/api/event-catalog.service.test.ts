import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventCatalogService } from '../../../../apps/api/src/endpoints/events/event-catalog/event-catalog.service';

const tracking = { sessionId: 'session-1' } as never;

function events(count: number) {
  return Array.from({ length: count }, (_, index) => ({ id: `event-${index}` }));
}

function createService() {
  const repository = { listUpcomingPublished: vi.fn().mockResolvedValue(events(3)), findPublishedById: vi.fn() };
  const views = { withCovers: vi.fn(async (list: unknown[]) => list), withDetails: vi.fn(async (event: object) => ({ ...event, images: [] })) };
  const search = { search: vi.fn() };
  const capture = { recordSearch: vi.fn(), recordDetailView: vi.fn() };
  const service = new EventCatalogService(repository as never, views as never, search as never, capture as never);
  return { service, repository, views, search, capture };
}

let setup: ReturnType<typeof createService>;

beforeEach(() => {
  setup = createService();
});

describe('EventCatalogService', () => {
  it('browses upcoming published events without searching', async () => {
    const result = await setup.service.listPublic({ limit: 20, offset: 0 } as never, tracking);
    expect(result).toHaveLength(3);
    expect(setup.repository.listUpcomingPublished).toHaveBeenCalledWith(20, 0);
    expect(setup.search.search).not.toHaveBeenCalled();
  });

  it('pages through ranked search results and records the full ranking', async () => {
    setup.search.search.mockResolvedValue(events(25));
    const query = { q: 'cozy jazz', limit: 20, offset: 20 };
    const result = await setup.service.listPublic(query as never, tracking);
    expect(result.map((event: { id: string }) => event.id)).toEqual(['event-20', 'event-21', 'event-22', 'event-23', 'event-24']);
    expect(setup.capture.recordSearch).toHaveBeenCalledWith(query, events(25).map(({ id }) => id), tracking);
  });

  it('returns details for a published event and counts the view', async () => {
    setup.repository.findPublishedById.mockResolvedValue({ id: 'event-1' });
    await expect(setup.service.findPublic('event-1', tracking)).resolves.toEqual({ id: 'event-1', images: [] });
    expect(setup.capture.recordDetailView).toHaveBeenCalledWith('event-1', tracking);
  });

  it('does not reveal unpublished events', async () => {
    setup.repository.findPublishedById.mockResolvedValue(null);
    await expect(setup.service.findPublic('draft-event', tracking)).rejects.toThrow(NotFoundException);
    expect(setup.capture.recordDetailView).not.toHaveBeenCalled();
  });
});
