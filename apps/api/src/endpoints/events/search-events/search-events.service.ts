import {
  EventRepository,
  EventSearchRepository,
  type EventEntity,
  type EventSearchCandidateInterface,
} from '@eps-nibiru/eps-db';
import { OpenAiEmbeddingsService } from '@eps-nibiru/openai';
import { Injectable, Logger } from '@nestjs/common';
import { VoyageRerankerService } from '../../../common/voyage-reranker/voyage-reranker.service';
import { toProviderDocument } from '../event-search-text.utils';
import { resolveSearchLocation } from './search-location.utils';

const candidatesPerBranch = 60;
const maximumRankedEvents = 100;
const rankOffset = 60;

@Injectable()
export class SearchEventsService {
  private readonly logger = new Logger(SearchEventsService.name);

  constructor(
    private readonly events: EventRepository,
    private readonly documents: EventSearchRepository,
    private readonly embeddings: OpenAiEmbeddingsService,
    private readonly reranker: VoyageRerankerService,
  ) {}

  async search(query: string, offset: number): Promise<EventEntity[]> {
    if (offset >= maximumRankedEvents) {
      return [];
    }
    const { cities, cityOnly } = resolveSearchLocation(query, await this.documents.listPublishedCities());
    const [keywords, semantic] = await Promise.all([
      this.documents.searchKeywords(cityOnly ? '' : query, candidatesPerBranch, cities),
      this.findSemanticCandidates(query, cities),
    ]);
    const candidates = this.mergeCandidates(keywords, semantic);
    if (candidates.length === 0) {
      return [];
    }

    const ordered = await this.rerank(query, candidates);
    const events = await this.events.findPublishedByIds(
      ordered.map((candidate) => candidate.eventId),
      cities,
    );
    const byId = new Map(events.map((event) => [event.id, event]));
    return ordered.flatMap(({ eventId }) => {
      const event = byId.get(eventId);
      return event ? [event] : [];
    });
  }

  private async findSemanticCandidates(query: string, cities: string[]): Promise<EventSearchCandidateInterface[]> {
    if (!this.embeddings.isConfigured()) {
      return [];
    }
    try {
      const embedding = await this.embeddings.embed(query, {
        abortSignal: AbortSignal.timeout(3500),
        maxRetries: 0,
      });
      return await this.documents.searchEmbeddings(
        embedding,
        this.embeddings.modelName,
        candidatesPerBranch,
        cities,
      );
    } catch {
      this.logger.warn('Event vector search is unavailable; using keyword matches');
      return [];
    }
  }

  private mergeCandidates(
    keywords: EventSearchCandidateInterface[],
    semantic: EventSearchCandidateInterface[],
  ): EventSearchCandidateInterface[] {
    const scores = new Map<string, { candidate: EventSearchCandidateInterface; score: number }>();
    for (const ranked of [keywords, semantic]) {
      ranked.forEach((candidate, index) => {
        const score = 1 / (rankOffset + index + 1);
        const previous = scores.get(candidate.eventId);
        scores.set(candidate.eventId, { candidate, score: (previous?.score ?? 0) + score });
      });
    }
    return [...scores.values()]
      .sort((left, right) => right.score - left.score)
      .slice(0, maximumRankedEvents)
      .map(({ candidate }) => candidate);
  }

  private async rerank(
    query: string,
    candidates: EventSearchCandidateInterface[],
  ): Promise<EventSearchCandidateInterface[]> {
    if (!this.reranker.isConfigured()) {
      return candidates;
    }
    try {
      const order = await this.reranker.rerank(
        query,
        candidates.map((candidate) => toProviderDocument(candidate.document)),
      );
      return order.map((index) => candidates[index]);
    } catch {
      this.logger.warn('Event reranking is unavailable; using retrieval order');
      return candidates;
    }
  }
}
