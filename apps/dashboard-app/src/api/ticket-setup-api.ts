import { requestJson } from './api-client';
import type { TicketSetupInterface } from './interfaces/ticket-setup.interface';
import type { TicketTierInputInterface } from './interfaces/ticket-tier-input.interface';

export function getTicketSetup(eventId: string, accessToken: string, signal?: AbortSignal) {
  return requestJson<TicketSetupInterface>(`/events/${eventId}/ticketing`, { accessToken, signal });
}

export function saveTicketTiers(eventId: string, accessToken: string, tiers: TicketTierInputInterface[]) {
  return requestJson<TicketSetupInterface>(`/events/${eventId}/ticketing/tiers`, {
    method: 'PUT', accessToken, body: { tiers },
  });
}

export function openTicketSales(eventId: string, accessToken: string) {
  return requestJson<TicketSetupInterface>(`/events/${eventId}/ticketing/open`, { method: 'POST', accessToken });
}
