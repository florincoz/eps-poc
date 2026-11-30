export interface EventDetailsInterface {
  name: string;
  description?: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  timeZone?: string;
  venueName?: string | null;
  address?: string | null;
  city?: string | null;
  category?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  onlineUrl?: string | null;
  render3dUrl?: string | null;
  render3dQuoteRequested?: boolean;
  render3dQuoteBrief?: string | null;
  capacity?: number | null;
}
