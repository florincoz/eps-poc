import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventSearchDocumentEntity } from '../entities/event-search-document.entity';
import type { EventEmbeddingJobInterface } from '../interfaces/event-embedding-job.interface';
import type { EventSearchCandidateInterface } from '../interfaces/event-search-candidate.interface';

const minimumFallbackSimilarity = 0.35;
const documentWithCategory = "concat_ws(E'\\n', 'Category: ' || NULLIF(btrim(e.category), ''), d.document)";

@Injectable()
export class EventSearchRepository {
  constructor(
    @InjectRepository(EventSearchDocumentEntity)
    private readonly documents: Repository<EventSearchDocumentEntity>,
  ) {}

  async listPublishedCities(): Promise<string[]> {
    const rows: { city: string }[] = await this.documents.query(`
      SELECT DISTINCT city FROM events
      WHERE status = 'published' AND deleted_at IS NULL AND city IS NOT NULL
    `);
    return rows.map(({ city }) => city);
  }

  searchKeywords(query: string, limit: number, cities: string[]): Promise<EventSearchCandidateInterface[]> {
    const literal = query ? '%' + query.replace(/[\\%_]/g, '\\$&') + '%' : null;
    const words = query.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu);
    const categoryPrefix = words?.length === 1 && words[0].length >= 3 ? `${words[0]}%` : null;
    return this.documents.query(
      `WITH input AS (
         SELECT CASE WHEN count(*) > 0
           THEN to_tsquery('simple', string_agg(quote_literal(token), ' | '))
         END AS terms,
         phraseto_tsquery('simple', $1) AS phrase,
         plainto_tsquery('english', $1) AS english_terms,
         plainto_tsquery('romanian', $1) AS romanian_terms
         FROM unnest(tsvector_to_array(to_tsvector('simple', $1))) AS lexemes(token)
       )
       SELECT d.event_id AS "eventId", ${documentWithCategory} AS document,
         ($2::text IS NULL OR category.matches
           OR to_tsvector('simple', topic.content) @@ input.phrase
           OR to_tsvector('english', topic.content) @@ input.english_terms
           OR to_tsvector('romanian', topic.content) @@ input.romanian_terms) AS "matchesWithoutReranking"
       FROM event_search_documents AS d
       INNER JOIN events AS e ON e.id = d.event_id
       CROSS JOIN input
       CROSS JOIN LATERAL (SELECT concat_ws(' ', e.name, e.description, e.category, e.venue_name) AS content) AS topic
       CROSS JOIN LATERAL (SELECT coalesce(e.category ILIKE $5, false) AS matches) AS category
       WHERE e.status = 'published' AND e.deleted_at IS NULL
         AND (cardinality($4::text[]) = 0 OR e.city = ANY($4))
         AND ($2::text IS NULL OR category.matches OR d.document ILIKE $2
           OR to_tsvector('simple', d.document) @@ input.terms)
       ORDER BY category.matches DESC, (e.name ILIKE $2) DESC, (d.document ILIKE $2) DESC,
         ts_rank(to_tsvector('simple', d.document), input.terms) DESC NULLS LAST,
         e.starts_at ASC, e.id ASC
       LIMIT $3`,
      [query, literal, limit, cities, categoryPrefix],
    );
  }

  searchEmbeddings(
    embedding: number[],
    model: string,
    limit: number,
    cities: string[],
  ): Promise<EventSearchCandidateInterface[]> {
    return this.documents.query(
      `SELECT d.event_id AS "eventId", ${documentWithCategory} AS document,
         (1 - (d.embedding <=> $1::vector) >= $5) AS "matchesWithoutReranking"
       FROM event_search_documents AS d
       INNER JOIN events AS e ON e.id = d.event_id
       WHERE e.status = 'published' AND e.deleted_at IS NULL
         AND (cardinality($4::text[]) = 0 OR e.city = ANY($4))
         AND d.embedding_model = $2 AND vector_dims(d.embedding) = vector_dims($1::vector)
       ORDER BY d.embedding <=> $1::vector, e.starts_at ASC, e.id ASC
       LIMIT $3`,
      [this.vectorLiteral(embedding), model, limit, cities, minimumFallbackSimilarity],
    );
  }

  claimEmbeddings(model: string, limit: number): Promise<EventEmbeddingJobInterface[]> {
    return this.documents.query(
      `WITH ready AS (
         SELECT event_id
         FROM event_search_documents
         WHERE embedding_model IS DISTINCT FROM $1 AND available_at <= now()
         ORDER BY available_at, event_id
         LIMIT $2 FOR UPDATE SKIP LOCKED
       ), claimed AS (
         UPDATE event_search_documents AS d
         SET lease_token = gen_random_uuid(), available_at = now() + interval '1 minute'
         FROM ready
         WHERE d.event_id = ready.event_id
         RETURNING d.event_id, d.document, d.lease_token
       )
       SELECT event_id AS "eventId", document, lease_token AS "leaseToken" FROM claimed`,
      [model, limit],
    );
  }

  async storeEmbedding(
    job: EventEmbeddingJobInterface,
    model: string,
    embedding: number[],
  ): Promise<void> {
    await this.documents.query(
      `UPDATE event_search_documents
       SET embedding = $3::vector, embedding_model = $4, lease_token = NULL, available_at = now()
       WHERE event_id = $1 AND lease_token = $2`,
      [job.eventId, job.leaseToken, this.vectorLiteral(embedding), model],
    );
  }

  async retryEmbeddings(jobs: EventEmbeddingJobInterface[]): Promise<void> {
    await this.documents.query(
      `UPDATE event_search_documents AS d
       SET lease_token = NULL, available_at = now() + interval '30 seconds'
       FROM unnest($1::uuid[], $2::uuid[]) AS failed(event_id, lease_token)
       WHERE d.event_id = failed.event_id AND d.lease_token = failed.lease_token`,
      [jobs.map((job) => job.eventId), jobs.map((job) => job.leaseToken)],
    );
  }

  private vectorLiteral(values: number[]): string {
    if (!values.every(Number.isFinite) || !values.some((value) => value !== 0)) {
      throw new Error('Invalid event search embedding');
    }
    return JSON.stringify(values);
  }
}
