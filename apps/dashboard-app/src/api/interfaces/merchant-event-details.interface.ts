import type { EventImageInterface } from './event-image.interface';
import type { MerchantEventInterface } from './merchant-event.interface';

export interface MerchantEventDetailsInterface extends MerchantEventInterface {
  images: EventImageInterface[];
  attendeeCount: number;
  likeCount: number;
}
