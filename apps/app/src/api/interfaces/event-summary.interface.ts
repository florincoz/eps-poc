import type { EventImageInterface } from './event-image.interface';
import type { EventInterface } from './event.interface';

export interface EventSummaryInterface extends EventInterface {
  coverImage: EventImageInterface | null;
}
