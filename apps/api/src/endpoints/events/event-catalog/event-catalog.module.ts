import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { SearchEventsModule } from '../search-events/search-events.module';
import { EventCatalogService } from './event-catalog.service';

@Module({
  imports: [ApiRepositoriesModule, SearchEventsModule],
  providers: [EventCatalogService],
  exports: [EventCatalogService],
})
export class EventCatalogModule {}
