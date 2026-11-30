import { EventRevenueRepository, type EventRevenueRowInterface } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import { analyticsWindow, publicWindow } from '../analytics-window.utils';
import type { AnalyticsQueryDto } from '../dtos/analytics-query.dto';

function currencyTotals({
  currency, paidTickets, refundedTickets, netPaidTickets, grossTicketRevenueMinor, refundedTicketRevenueMinor,
  netTicketRevenueMinor, officeFeesAccruedMinor, officeFeesReversedMinor, netOfficeFeeRevenueMinor,
}: EventRevenueRowInterface) {
  return {
    currency, paidTickets, refundedTickets, netPaidTickets, grossTicketRevenueMinor, refundedTicketRevenueMinor,
    netTicketRevenueMinor, officeFeesAccruedMinor, officeFeesReversedMinor, netOfficeFeeRevenueMinor,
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
    return {
      window: publicWindow(window),
      feeBasis: 'net_paid_tickets',
      totals: rows.filter(({ dimension }) => dimension === 'total').map(currencyTotals),
      byEvent: rows.filter(({ dimension }) => dimension === 'event').map((row) => ({
        eventId: row.eventId, eventName: row.eventName, merchantId: row.merchantId, ...currencyTotals(row),
      })),
      ...(merchantId === null ? {
        byOrganizer: rows.filter(({ dimension }) => dimension === 'organizer').map((row) => ({
          merchantId: row.merchantId, organizerName: row.organizerName, ...currencyTotals(row),
        })),
      } : {}),
    };
  }
}
