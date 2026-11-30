export interface TicketPaymentInputInterface {
  eventId: string;
  source: string;
  externalPaymentId: string;
  currency: string;
  ticketCount: number;
  amountMinor: number;
  paidAt: Date;
}
