import { EventSearchRepository } from '@eps-nibiru/eps-db';
import { OpenAiEmbeddingsService } from '@eps-nibiru/openai';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { toProviderDocument } from '../event-search-text.utils';

@Injectable()
export class IndexEventEmbeddingsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(IndexEventEmbeddingsService.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;

  constructor(
    private readonly documents: EventSearchRepository,
    private readonly embeddings: OpenAiEmbeddingsService,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.embeddings.isConfigured()) {
      return;
    }
    this.poll();
    this.timer = setInterval(() => this.poll(), 5000).unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private poll(): void {
    this.running ??= this.indexBatch()
      .catch(() => this.logger.warn('Could not process the event embedding queue'))
      .finally(() => {
        this.running = undefined;
      });
  }

  private async indexBatch(): Promise<void> {
    const model = this.embeddings.modelName;
    const jobs = await this.documents.claimEmbeddings(model, 8);
    if (jobs.length === 0) {
      return;
    }

    try {
      const vectors = await this.embeddings.embedMany(
        jobs.map((job) => toProviderDocument(job.document)),
        { abortSignal: AbortSignal.timeout(12000), maxRetries: 0 },
      );
      if (vectors.length !== jobs.length) {
        throw new Error('OpenAI returned the wrong number of event embeddings');
      }
      const writes = await Promise.allSettled(
        jobs.map((job, index) => this.documents.storeEmbedding(job, model, vectors[index])),
      );
      if (writes.some((write) => write.status === 'rejected')) {
        throw new Error('Could not store the entire event embedding batch');
      }
    } catch {
      await this.documents.retryEmbeddings(jobs);
      this.logger.warn('Event embedding failed; the queue will retry');
    }
  }
}
