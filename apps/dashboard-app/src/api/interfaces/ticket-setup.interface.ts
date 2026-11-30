import type { TicketTierInputInterface } from './ticket-tier-input.interface';

export interface TicketSetupInterface {
  enabled: boolean;
  tiers: (TicketTierInputInterface & { id: string })[];
}
