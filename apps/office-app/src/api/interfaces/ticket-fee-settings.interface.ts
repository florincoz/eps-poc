import type { TicketFeeRateInterface } from './ticket-fee-rate.interface';

export interface TicketFeeSettingsInterface {
  merchantId: string;
  eventId: string | null;
  configuredFee: TicketFeeRateInterface | null;
  effectiveFee: (TicketFeeRateInterface & { source: 'event' | 'organizer' }) | null;
}
