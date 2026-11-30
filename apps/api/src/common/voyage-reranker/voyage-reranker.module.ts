import { Module } from '@nestjs/common';
import { VoyageRerankerService } from './voyage-reranker.service';

@Module({
  providers: [VoyageRerankerService],
  exports: [VoyageRerankerService],
})
export class VoyageRerankerModule {}
