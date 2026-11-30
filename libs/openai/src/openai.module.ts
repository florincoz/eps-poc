import { Module } from '@nestjs/common';
import { OpenAiEmbeddingsModule } from './openai-embeddings/openai-embeddings.module';
import { OpenAiInferenceModule } from './openai-inference/openai-inference.module';

@Module({
  imports: [OpenAiInferenceModule, OpenAiEmbeddingsModule],
  exports: [OpenAiInferenceModule, OpenAiEmbeddingsModule],
})
export class OpenAiModule {}
