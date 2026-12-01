export interface OwnedTicketInterface {
  id: string;
  eventId: string;
  eventName: string;
  tierName: string;
  faceValueMinor: number;
  currency: string;
  version: number;
  expiresAt: string;
  canResell: boolean;
  listingId: string | null;
  listingStatus: 'available' | 'pending' | null;
  redeemed: boolean;
  resaleFeeBasisPoints: number;
  credential: { payload: string; signature: string } | null;
  seed: string | null;
}
