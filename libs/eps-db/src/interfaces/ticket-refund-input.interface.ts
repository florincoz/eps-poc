export interface TicketRefundInputInterface {
  externalRefundId: string;
  refundedTickets: number;
  amountMinor: number;
  refundedAt: Date;
}
