export interface PublicTicketTierInterface {
  id: string;
  name: string;
  priceMinor: number;
  currency: string;
  saleStartsAt: string;
  saleEndsAt: string;
  available: number;
}
