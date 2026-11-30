import type { AnalyticsVolumeInterface } from './analytics-volume.interface';

export interface ActivityBreakdownInterface extends AnalyticsVolumeInterface {
  dimension: 'event' | 'city' | 'venue' | 'category';
  eventId: string | null;
  name: string | null;
  city: string | null;
  venue: string | null;
  category: string | null;
}
