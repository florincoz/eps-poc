export interface TicketPaymentInterface {
  id: string;
  status: 'processing' | 'paid' | 'failed' | 'refunded';
  message: string | null;
  verifying: boolean;
  provider: string | null;
  ticketIds: string[];
}
