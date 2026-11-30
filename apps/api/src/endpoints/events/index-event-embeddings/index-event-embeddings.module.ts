import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { IndexEventEmbeddingsService } from './index-event-embeddings.service';

@Module({
  imports: [ApiRepositoriesModule, OpenAiModule],
  providers: [IndexEventEmbeddingsService],
})
export class IndexEventEmbeddingsModule {}
