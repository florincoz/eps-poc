export interface EventInterface {
  id: string;
  name: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  timeZone: string;
  venueName: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  countryCode: string | null;
  onlineUrl: string | null;
  capacity: number | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}
