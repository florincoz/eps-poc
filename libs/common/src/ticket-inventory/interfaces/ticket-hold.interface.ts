import type { PricedTicketHoldLineInterface } from './priced-ticket-hold-line.interface';

export interface TicketHoldInterface {
  id: string;
  status: 'active' | 'processing' | 'committed' | 'canceled' | 'expired';
  items: PricedTicketHoldLineInterface[];
  currency: string;
  totalMinor: number;
  expiresAt: number;
  serverTime: number;
}
