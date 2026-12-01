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
  const documents = {
    listPublishedCities: vi.fn(async () => ['Bucharest', 'Cluj-Napoca', 'Brașov', 'brasov']),
    searchKeywords: vi.fn(),
    searchEmbeddings: vi.fn(),
  };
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

  it('scopes keyword and embedding candidates to the named city before reranking', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('local')]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('semantic')]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([1, 0]);

    const query = 'family activities în Brasov';
    const results = await setup.service.search(query, 0);
    const cityNames = ['Brașov', 'brasov'];
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith(query, 60, cityNames);
    expect(setup.documents.searchEmbeddings).toHaveBeenCalledWith([0.1, 0.2], 'test-embedding', 60, cityNames);
    expect(setup.events.findPublishedByIds).toHaveBeenCalledWith(['semantic', 'local'], cityNames);
    expect(results.map((event) => event.id)).toEqual(['semantic', 'local']);
  });

  it.each([
    ['in Cluj-Napoca', '', ['Cluj-Napoca']],
    ['Brasov', '', ['Brașov', 'brasov']],
    ['a concert near Cluj', 'a concert near Cluj', []],
    ['jazz in Bucharest or Cluj-Napoca', 'jazz in Bucharest or Cluj-Napoca', []],
  ])('handles the city in %s during keyword search', async (query, keywordQuery, cities) => {
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.embeddings.isConfigured.mockReturnValue(false);

    await setup.service.search(query, 0);
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith(keywordQuery, 60, cities);
  });

  it('keeps translated city names eligible for unscoped hybrid retrieval', async () => {
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('local')]);

    const query = 'jazz în București';
    await expect(setup.service.search(query, 0)).resolves.toEqual(publishedEvents(['local']));
    expect(setup.embeddings.embed).toHaveBeenCalledWith(query, expect.anything());
    expect(setup.documents.searchEmbeddings).toHaveBeenCalledWith([0.1, 0.2], 'test-embedding', 60, []);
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
