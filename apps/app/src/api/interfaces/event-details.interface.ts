import type { EventImageInterface } from './event-image.interface';
import type { EventSummaryInterface } from './event-summary.interface';

export interface EventDetailsInterface extends EventSummaryInterface {
  render3dUrl: string | null;
  images: EventImageInterface[];
  attendeeCount: number;
  likeCount: number;
  paidTicketsEnabled?: boolean;
}
