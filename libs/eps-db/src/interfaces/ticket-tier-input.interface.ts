export interface TicketTierInputInterface {
  name: string;
  capacity: number;
  priceMinor: number;
  currency: string;
  saleStartsAt: Date;
  saleEndsAt: Date;
}
