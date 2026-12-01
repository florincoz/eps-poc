import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchEventsService } from '../../../../apps/api/src/endpoints/events/search-events/search-events.service';

function candidate(eventId: string, matchesWithoutReranking = true) {
  return { eventId, document: `Document for ${eventId}`, matchesWithoutReranking };
}

function publishedEvents(ids: string[]) {
  return ids.map((id) => ({ id, name: `Event ${id}` }));
}

function createService() {
  const events = { findPublishedByIds: vi.fn(async (ids: string[]) => publishedEvents(ids)) };
  const documents = {
    listPublishedCities: vi.fn(async () => ['Bucharest', 'Cluj-Napoca', 'Brașov', 'brasov', 'Timișoara']),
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
  vi.stubEnv('VOYAGE_RERANK_MIN_SCORE', undefined);
  setup = createService();
});

afterEach(() => vi.unstubAllEnvs());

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
    setup.reranker.rerank.mockResolvedValue([
      { index: 2, relevance_score: 0.92 },
      { index: 0, relevance_score: 0.87 },
      { index: 1, relevance_score: 0.82 },
    ]);
    const results = await setup.service.search('rooftop party', 0);
    expect(results.map((event) => event.id)).toEqual(['c', 'a', 'b']);
  });

  it('returns the street-food matches and drops the weakly related nightclubs', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('food-market'), candidate('nightclub', false)]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('food-trucks'), candidate('warehouse')]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([
      { index: 0, relevance_score: 0.93 },
      { index: 1, relevance_score: 0.84 },
      { index: 2, relevance_score: 0.61 },
      { index: 3, relevance_score: 0.22 },
    ]);

    const results = await setup.service.search('Street food', 0);
    expect(results.map((event) => event.id)).toEqual(['food-market', 'food-trucks']);
  });

  it('keeps technology events for a broad search with modest scores', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('tech-workshop'), candidate('tech-talk')]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('techno-night', false)]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([
      { index: 0, relevance_score: 0.41 },
      { index: 1, relevance_score: 0.29 },
      { index: 2, relevance_score: 0.27 },
    ]);

    await expect(setup.service.search('tech', 0)).resolves.toEqual(
      publishedEvents(['tech-workshop', 'tech-talk']),
    );
  });

  it('keeps embedding-supported music matches with the previous minimum score', async () => {
    vi.stubEnv('VOYAGE_RERANK_MIN_SCORE', '0.5');
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.documents.searchEmbeddings.mockResolvedValue([
      candidate('indie-show'), candidate('photo-exhibit', false), candidate('jazz-night'),
    ]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([
      { index: 0, relevance_score: 0.38 },
      { index: 1, relevance_score: 0.31 },
      { index: 2, relevance_score: 0.28 },
    ]);

    await expect(setup.service.search('muzica', 0)).resolves.toEqual(
      publishedEvents(['indie-show', 'jazz-night']),
    );
  });

  it('still returns no results for a broad query with weak retrieval and reranking', async () => {
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('unrelated', false)]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([{ index: 0, relevance_score: 0.24 }]);

    await expect(setup.service.search('parasailing', 0)).resolves.toEqual([]);
  });

  it('returns an empty result when the strongest reranked candidate is weak', async () => {
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('unrelated')]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([{ index: 0, relevance_score: 0.29 }]);

    await expect(setup.service.search('ice climbing', 0)).resolves.toEqual([]);
    expect(setup.events.findPublishedByIds).not.toHaveBeenCalled();
  });

  it('scopes keyword and embedding candidates to the named city before reranking', async () => {
    setup.documents.searchKeywords.mockResolvedValue([candidate('local')]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('semantic')]);
    setup.reranker.isConfigured.mockReturnValue(true);
    setup.reranker.rerank.mockResolvedValue([
      { index: 1, relevance_score: 0.9 },
      { index: 0, relevance_score: 0.85 },
    ]);

    const query = 'family activities în Brasov';
    const results = await setup.service.search(query, 0);
    const cityNames = ['Brașov', 'brasov'];
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith('family activities', 60, cityNames);
    expect(setup.embeddings.embed).toHaveBeenCalledWith('family activities', expect.anything());
    expect(setup.documents.searchEmbeddings).toHaveBeenCalledWith([0.1, 0.2], 'test-embedding', 60, cityNames);
    expect(setup.events.findPublishedByIds).toHaveBeenCalledWith(['semantic', 'local'], cityNames);
    expect(results.map((event) => event.id)).toEqual(['semantic', 'local']);
  });

  it.each([
    ['in Cluj-Napoca', '', 100, ['Cluj-Napoca']],
    ['Brasov', '', 100, ['Brașov', 'brasov']],
    ['Muzica in Cluj', 'Muzica', 60, ['Cluj-Napoca']],
    ['Muzică în Timișoara', 'Muzică', 60, ['Timișoara']],
    ['Muzica in Timisoara', 'Muzica', 60, ['Timișoara']],
    ['a concert near Cluj', 'a concert near Cluj', 60, []],
    ['jazz in Bucharest or Cluj', 'jazz in Bucharest or Cluj', 60, []],
  ])('handles the city in %s during keyword search', async (query, keywordQuery, limit, cities) => {
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.embeddings.isConfigured.mockReturnValue(false);

    await setup.service.search(query, 0);
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith(keywordQuery, limit, cities);
  });

  it('leaves a shortened name to hybrid retrieval if it identifies multiple catalog cities', async () => {
    setup.documents.listPublishedCities.mockResolvedValue(['Târgu-Jiu', 'Târgu-Mureș']);
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.documents.searchEmbeddings.mockResolvedValue([]);

    await setup.service.search('concert in Targu', 0);
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith('concert in Targu', 60, []);
  });

  it('keeps ordinary words in the query when they happen to be short city names', async () => {
    setup.documents.listPublishedCities.mockResolvedValue(['New-York', 'Bucharest']);
    setup.documents.searchKeywords.mockResolvedValue([]);
    setup.documents.searchEmbeddings.mockResolvedValue([]);

    await setup.service.search('new jazz in Bucharest', 0);
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith('new jazz', 60, ['Bucharest']);
  });

  it('lists events stored under either form of an unambiguous shortened city name', async () => {
    setup.documents.listPublishedCities.mockResolvedValue(['Cluj', 'Cluj-Napoca']);
    setup.documents.searchKeywords.mockResolvedValue([candidate('local')]);
    setup.reranker.isConfigured.mockReturnValue(true);

    await expect(setup.service.search('Cluj', 0)).resolves.toEqual(publishedEvents(['local']));
    expect(setup.documents.searchKeywords).toHaveBeenCalledWith('', 100, ['Cluj-Napoca', 'Cluj']);
    expect(setup.embeddings.embed).not.toHaveBeenCalled();
    expect(setup.reranker.rerank).not.toHaveBeenCalled();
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
    setup.documents.searchKeywords.mockResolvedValue([candidate('first'), candidate('incidental', false)]);
    setup.documents.searchEmbeddings.mockResolvedValue([candidate('first', false), candidate('second')]);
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
