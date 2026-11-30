import type { EventImageInterface } from './event-image.interface';
import type { ModeratedEventInterface } from './moderated-event.interface';

export interface ModeratedEventDetailsInterface extends ModeratedEventInterface {
  images: EventImageInterface[];
  attendeeCount: number;
  likeCount: number;
}
