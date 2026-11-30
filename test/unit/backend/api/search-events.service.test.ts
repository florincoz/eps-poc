import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchEventsService } from '../../../../apps/api/src/endpoints/events/search-events/search-events.service';

function candidate(eventId: string) {
  return { eventId, document: `Document for ${eventId}` };
}

function publishedEvents(ids: string[]) {
  return ids.map((id) => ({ id, name: `Event ${id}` }));
}

function createService() {
  const events = { findPublishedByIds: vi.fn(async (ids: string[]) => publishedEvents(ids)) };
  const documents = { searchKeywords: vi.fn(), searchEmbeddings: vi.fn() };
  const embeddings = { isConfigured: vi.fn(() => true), embed: vi.fn(async () => [0.1, 0.2]), modelName: 'test-embedding' };
  const reranker = { isConfigured: vi.fn(() => false), rerank: vi.fn() };
  const service = new SearchEventsService(events as never, documents as never, embeddings as never, reranker as never);
  return { service, events, documents, embeddings, reranker };
}

let setup: ReturnType<typeof createService>;

beforeEach(() => {
  setup = createService();
});

describe('SearchEventsService', () => {
  it('ranks events found by both keyword and meaning above single matches', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('keyword-only'), candidate('both')]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('both'), candidate('meaning-only')]);
    const results = await setup.service.search('cozy jazz', 0);
    expect(results.map((event) => event.id)).toEqual(['both', 'keyword-only', 'meaning-only']);
  });

  it('uses the reranker order when it is configured', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('a'), candidate('b'), candidate('c')]);
    setup.documents.searchEmbeddings.mockResolvedValue([]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([2, 0, 1]);
    const results = await setup.service.search('rooftop party', 0);
    expect(results.map((event) => event.id)).toEqual(['c', 'a', 'b']);
  });

  it('falls back to keyword matches when the embedding provider fails', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('keyword')]);
    setup.embeddings.embed.mockRejectedValue(new Error('timeout'));
    const results = await setup.service.search('wine tasting', 0);
    expect(results.map((event) => event.id)).toEqual(['keyword']);
    expect(setup.documents.searchEmbeddings).not.toHaveBeenCalled();
  });

  it('falls back to retrieval order when reranking fails', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('first'), candidate('second')]);
    setup.documents.searchEmbeddings.mockResolvedValue([]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockRejectedValue(new Error('rate limited'));
    const results = await setup.service.search('kids workshop', 0);
    expect(results.map((event) => event.id)).toEqual(['first', 'second']);
  });

  it('drops candidates that are no longer published', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('live'), candidate('cancelled')]);
    setup.documents.searchEmbeddings.mockResolvedValue([]);
    setup.events.findPublishedByIds.mockResolvedValue(publishedEvents(['live']));
    const results = await setup.service.search('anything', 0);
    expect(results.map((event) => event.id)).toEqual(['live']);
  });

  it('returns nothing past the ranked window without calling providers', async () => {
    await expect(setup.service.search('jazz', 100)).resolves.toEqual([]);
    expect(setup.documents.searchKeywords).not.toHaveBeenCalled();
  });
});
