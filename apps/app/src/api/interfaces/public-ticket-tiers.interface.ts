import type { PublicTicketTierInterface } from './public-ticket-tier.interface';

export interface PublicTicketTiersInterface {
  tiers: PublicTicketTierInterface[];
  accountLimit: number;
}
