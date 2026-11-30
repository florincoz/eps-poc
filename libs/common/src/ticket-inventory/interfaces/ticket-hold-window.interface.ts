export interface TicketHoldWindowInterface {
  holdUntil: number | null;
  retryAt: number | null;
  serverTime: number;
}
