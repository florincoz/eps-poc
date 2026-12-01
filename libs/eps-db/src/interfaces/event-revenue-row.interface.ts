export interface EventRevenueRowInterface {
  dimension: 'total' | 'event' | 'organizer';
  merchantId: string | null;
  organizerName: string | null;
  eventId: string | null;
  eventName: string | null;
  currency: string;
  paidTickets: number;
  refundedTickets: number;
  netPaidTickets: number;
  grossTicketRevenueMinor: string;
  refundedTicketRevenueMinor: string;
  netTicketRevenueMinor: string;
  officeFeesAccruedMinor: string;
  officeFeesReversedMinor: string;
  netOfficeFeeRevenueMinor: string;
  resoldTickets: number;
  resaleFeeRevenueMinor: string;
  totalPlatformFeeRevenueMinor: string;
}
