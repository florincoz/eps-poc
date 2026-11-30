import { Injectable } from '@nestjs/common';
import { embed, embedMany } from 'ai';
import { createOpenAiProvider } from '../openai-provider';
import type { EmbeddingRequestOptionsInterface } from './interfaces/embedding-request-options.interface';

@Injectable()
export class OpenAiEmbeddingsService {
  readonly modelName = process.env.OPENAI_EMBEDDING_MODEL?.trim() || 'text-embedding-3-small';

  isConfigured(): boolean {
    return Boolean(process.env.OPENAI_API_KEY?.trim());
  }

  async embed(text: string, options: EmbeddingRequestOptionsInterface = {}): Promise<number[]> {
    const { embedding } = await embed({
      model: createOpenAiProvider().embedding(this.modelName),
      value: text,
      ...options,
    });
    return embedding;
  }

  async embedMany(
    texts: string[],
    options: EmbeddingRequestOptionsInterface = {},
  ): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const { embeddings } = await embedMany({
      model: createOpenAiProvider().embedding(this.modelName),
      values: texts,
      ...options,
    });
    return embeddings;
  }
}
