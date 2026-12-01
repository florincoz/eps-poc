export interface TicketPaymentInterface {
  id: string;
  status: 'processing' | 'paid' | 'failed' | 'refunded';
  message: string | null;
  ticketIds: string[];
}
