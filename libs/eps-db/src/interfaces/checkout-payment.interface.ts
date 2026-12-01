import type { CheckoutPaymentLineInterface } from './checkout-payment-line.interface';

export interface CheckoutPaymentInterface {
  id: string;
  eventId: string;
  customerId: string;
  holdId: string;
  resaleListingId: string | null;
  inventoryId: string;
  items: CheckoutPaymentLineInterface[];
  currency: string;
  amountMinor: string;
  state: 'queued' | 'routing' | 'authorizing' | 'reconciling' | 'captured' | 'paid' | 'failed' | 'refunded';
  attemptId: string | null;
  message: string | null;
}
