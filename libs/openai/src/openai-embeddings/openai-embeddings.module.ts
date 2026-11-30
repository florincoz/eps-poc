import { Module } from '@nestjs/common';
import { OpenAiEmbeddingsService } from './openai-embeddings.service';

@Module({
  providers: [OpenAiEmbeddingsService],
  exports: [OpenAiEmbeddingsService],
})
export class OpenAiEmbeddingsModule {}
