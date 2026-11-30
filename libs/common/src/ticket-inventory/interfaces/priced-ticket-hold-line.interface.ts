import type { TicketHoldLineInterface } from './ticket-hold-line.interface';

export interface PricedTicketHoldLineInterface extends TicketHoldLineInterface {
  name: string;
  priceMinor: number;
}
