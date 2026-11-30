import type { EventSearchCandidateInterface } from './event-search-candidate.interface';

export interface EventEmbeddingJobInterface extends EventSearchCandidateInterface {
  leaseToken: string;
}
