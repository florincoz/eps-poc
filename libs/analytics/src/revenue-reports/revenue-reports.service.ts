import { EventRevenueRepository, type EventRevenueRowInterface } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { analyticsWindow, publicWindow } from '../analytics-window.utils';
import type { AnalyticsQueryDto } from '../dtos/analytics-query.dto';

function currencyTotals({
  currency, paidTickets, refundedTickets, netPaidTickets, grossTicketRevenueMinor, refundedTicketRevenueMinor,
  netTicketRevenueMinor, officeFeesAccruedMinor, officeFeesReversedMinor, netOfficeFeeRevenueMinor,
  resoldTickets, resaleFeeRevenueMinor, totalPlatformFeeRevenueMinor,
}: EventRevenueRowInterface, includeResale: boolean) {
  return {
    currency, paidTickets, refundedTickets, netPaidTickets, grossTicketRevenueMinor, refundedTicketRevenueMinor,
    netTicketRevenueMinor, officeFeesAccruedMinor, officeFeesReversedMinor, netOfficeFeeRevenueMinor,
    ...(includeResale ? { resoldTickets, resaleFeeRevenueMinor, totalPlatformFeeRevenueMinor } : {}),
  };
}

@Injectable()
export class RevenueReportsService {
  constructor(private readonly revenue: EventRevenueRepository) {}

  async report(merchantId: string | null, query: AnalyticsQueryDto) {
    const window = analyticsWindow(merchantId, query);
    if (window.eventId && !(await this.revenue.canReadEvent(window.eventId, merchantId))) {
      throw new NotFoundException('Event not found');
    }
    const rows = await this.revenue.report(window);
    const isOffice = merchantId === null;
    return {
      window: publicWindow(window),
      feeBasis: 'net_paid_tickets',
      totals: rows.filter(({ dimension }) => dimension === 'total').map((row) => currencyTotals(row, isOffice)),
      byEvent: rows.filter(({ dimension }) => dimension === 'event').map((row) => ({
        eventId: row.eventId, eventName: row.eventName, merchantId: row.merchantId, ...currencyTotals(row, isOffice),
      })),
      ...(isOffice ? {
        byOrganizer: rows.filter(({ dimension, merchantId: organizerId }) => dimension === 'organizer' && organizerId !== null).map((row) => ({
          merchantId: row.merchantId, organizerName: row.organizerName, ...currencyTotals(row, true),
        })),
      } : {}),
    };
  }
}
