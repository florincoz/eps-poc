export interface TicketHoldInterface {
  id: string;
  status: 'active' | 'processing' | 'committed' | 'canceled' | 'expired';
  items: { tierId: string; quantity: number; name: string; priceMinor: number }[];
  currency: string;
  totalMinor: number;
  expiresAt: number;
  serverTime: number;
}
