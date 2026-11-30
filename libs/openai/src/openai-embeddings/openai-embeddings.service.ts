import { Injectable } from '@nestjs/common';
import { embed, embedMany } from 'ai';
import { createOpenAiProvider } from '../openai-provider';

@Injectable()
export class OpenAiEmbeddingsService {
  private readonly modelName =
    process.env.OPENAI_EMBEDDING_MODEL?.trim() || 'text-embedding-3-small';

  async embed(text: string): Promise<number[]> {
    const { embedding } = await embed({
      model: createOpenAiProvider().embedding(this.modelName),
      value: text,
    });
    return embedding;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const { embeddings } = await embedMany({
      model: createOpenAiProvider().embedding(this.modelName),
      values: texts,
    });
    return embeddings;
  }
}
