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
const defaultMinimumRelevanceScore = 0.3;
const maximumRelevanceScoreGap = 0.2;

function minimumRelevanceScore(): number {
  const configured = process.env.VOYAGE_RERANK_MIN_SCORE?.trim();
  const score = configured ? Number(configured) : defaultMinimumRelevanceScore;
  return score >= 0 && score <= 1 ? score : defaultMinimumRelevanceScore;
}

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
    const { cities, keywordQuery } = resolveSearchLocation(query, await this.documents.listPublishedCities());
    const [keywords, semantic] = await Promise.all([
      this.documents.searchKeywords(keywordQuery, keywordQuery ? candidatesPerBranch : maximumRankedEvents, cities),
      keywordQuery ? this.findSemanticCandidates(keywordQuery, cities) : [],
    ]);
    const candidates = this.mergeCandidates(keywords, semantic);
    if (candidates.length === 0) {
      return [];
    }

    const ordered = keywordQuery ? await this.rerank(query, keywordQuery, candidates) : candidates;
    if (ordered.length === 0) return [];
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
        scores.set(candidate.eventId, {
          candidate: {
            ...candidate,
            matchesWithoutReranking: candidate.matchesWithoutReranking ||
              (previous?.candidate.matchesWithoutReranking ?? false),
          },
          score: (previous?.score ?? 0) + score,
        });
      });
    }
    return [...scores.values()]
      .sort((left, right) => right.score - left.score)
      .slice(0, maximumRankedEvents)
      .map(({ candidate }) => candidate);
  }

  private async rerank(
    query: string,
    keywordQuery: string,
    candidates: EventSearchCandidateInterface[],
  ): Promise<EventSearchCandidateInterface[]> {
    if (this.reranker.isConfigured()) {
      try {
        const rankings = await this.reranker.rerank(
          `Score each event against the requested activity and place. For a broad topic, use the event's main activity or category, including across languages. Treat incidental mentions as weak matches.\nSearch: ${query}`,
          candidates.map((candidate) => toProviderDocument(candidate.document)),
        );
        const minimumScore = minimumRelevanceScore();
        const relativeCutoff = (rankings[0]?.relevance_score ?? 0) - maximumRelevanceScoreGap;
        const singleTopic = keywordQuery.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)?.length === 1;
        return rankings
          .filter(({ index, relevance_score }) =>
            relevance_score >= relativeCutoff &&
            (relevance_score >= minimumScore || (singleTopic && candidates[index].matchesWithoutReranking)),
          )
          .map(({ index }) => candidates[index]);
      } catch {
        this.logger.warn('Event reranking is unavailable; using keyword and embedding evidence');
      }
    }
    return candidates.filter(({ matchesWithoutReranking }) => matchesWithoutReranking);
  }
}
