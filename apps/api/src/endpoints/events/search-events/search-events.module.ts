import { OpenAiModule } from '@eps-nibiru/openai';
import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { VoyageRerankerModule } from '../../../common/voyage-reranker/voyage-reranker.module';
import { SearchEventsService } from './search-events.service';

@Module({
  imports: [ApiRepositoriesModule, OpenAiModule, VoyageRerankerModule],
  providers: [SearchEventsService],
  exports: [SearchEventsService],
})
export class SearchEventsModule {}
