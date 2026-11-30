import { Injectable } from '@nestjs/common';
import type { VoyageRerankEntryInterface } from './interfaces/voyage-rerank-entry.interface';

@Injectable()
export class VoyageRerankerService {
  isConfigured(): boolean {
    return Boolean(process.env.VOYAGE_API_KEY?.trim());
  }

  async rerank(query: string, documents: string[]): Promise<number[]> {
    if (documents.length === 0) {
      return [];
    }
    const key = process.env.VOYAGE_API_KEY?.trim();
    if (!key) {
      throw new Error('VOYAGE_API_KEY is not set');
    }

    const response = await fetch('https://api.voyageai.com/v1/rerank', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.VOYAGE_RERANK_MODEL?.trim() || 'rerank-2.5-lite',
        query,
        documents,
        return_documents: false,
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Voyage reranker returned HTTP ${response.status}`);
    }

    const { data } = (await response.json()) as { data?: VoyageRerankEntryInterface[] };
    if (
      !Array.isArray(data) ||
      data.length !== documents.length ||
      data.some(
        (entry) =>
          !entry ||
          !Number.isInteger(entry.index) ||
          entry.index < 0 ||
          entry.index >= documents.length ||
          !Number.isFinite(entry.relevance_score),
      ) ||
      new Set(data.map((entry) => entry.index)).size !== documents.length
    ) {
      throw new Error('Voyage reranker returned invalid rankings');
    }

    return data
      .sort((left, right) => right.relevance_score - left.relevance_score)
      .map((entry) => entry.index);
  }
}
