import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { EventCatalogService } from './event-catalog.service';

@Module({
  imports: [ApiRepositoriesModule],
  providers: [EventCatalogService],
  exports: [EventCatalogService],
})
export class EventCatalogModule {}
