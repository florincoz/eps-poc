import type { EventImageInterface } from './event-image.interface';
import type { ModeratedEventInterface } from './moderated-event.interface';

export interface ModeratedEventDetailsInterface extends ModeratedEventInterface {
  render3dQuoteBrief: string | null;
  organizerEmail: string | null;
  images: EventImageInterface[];
  attendeeCount: number;
  likeCount: number;
  hasPaidTicketing: boolean;
  gatesFrozenAt: string | null;
}
