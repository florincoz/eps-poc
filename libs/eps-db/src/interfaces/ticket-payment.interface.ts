import type { TicketPaymentInputInterface } from './ticket-payment-input.interface';

export interface TicketPaymentInterface extends Omit<TicketPaymentInputInterface, 'amountMinor'> {
  id: string;
  merchantId: string;
  amountMinor: string;
}
