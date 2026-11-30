import type { EventImageInterface } from './event-image.interface';
import type { EventSummaryInterface } from './event-summary.interface';

export interface EventDetailsInterface extends EventSummaryInterface {
  images: EventImageInterface[];
  attendeeCount: number;
  likeCount: number;
}
