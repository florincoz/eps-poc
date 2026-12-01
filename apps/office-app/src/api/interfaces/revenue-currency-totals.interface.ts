export interface RevenueCurrencyTotalsInterface {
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
