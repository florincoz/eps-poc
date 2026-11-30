export interface EventInputInterface {
  name: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  timeZone: string;
  venueName: string | null;
  address: string | null;
  city: string | null;
  category: string | null;
  postalCode: string | null;
  countryCode: string | null;
  onlineUrl: string | null;
  render3dUrl: string | null;
  render3dQuoteRequested: boolean;
  render3dQuoteBrief: string | null;
  capacity: number | null;
}
