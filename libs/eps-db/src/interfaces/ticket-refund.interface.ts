import type { TicketRefundInputInterface } from './ticket-refund-input.interface';

export interface TicketRefundInterface extends Omit<TicketRefundInputInterface, 'amountMinor'> {
  id: string;
  paymentId: string;
  amountMinor: string;
}
