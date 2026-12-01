import { requestJson } from './api-client';
import type { OwnedTicketInterface } from './interfaces/owned-ticket.interface';
import type { ResaleListingInterface } from './interfaces/resale-listing.interface';
import type { TicketPaymentInterface } from './interfaces/ticket-payment.interface';

export function getWallet(accessToken: string, signal?: AbortSignal) {
  return requestJson<OwnedTicketInterface[]>('/tickets', { accessToken, signal });
}

export function listResale({ eventId, after, listingId, accessToken, signal }: {
  eventId?: string;
  after?: string;
  listingId?: string;
  accessToken?: string;
  signal?: AbortSignal;
}) {
  const query = new URLSearchParams();
  if (eventId) query.set('eventId', eventId);
  if (after) query.set('after', after);
  if (listingId) query.set('listingId', listingId);
  return requestJson<ResaleListingInterface[]>(`/resale?${query}`, { accessToken, signal });
}

export function listTicket(ticketId: string, priceMinor: number, expectedFeeBasisPoints: number, accessToken: string) {
  return requestJson<{ id: string; priceMinor: number; feeMinor: number; proceedsMinor: number; feeBasisPoints: number }>(`/tickets/${ticketId}/resale`, {
    method: 'POST', accessToken, body: { priceMinor, expectedFeeBasisPoints },
  });
}

export function cancelListing(listingId: string, accessToken: string) {
  return requestJson<void>(`/resale/${listingId}`, { method: 'DELETE', accessToken });
}

export function startResalePayment(listingId: string, requestId: string, accessToken: string) {
  return requestJson<TicketPaymentInterface>(`/resale/${listingId}/payment`, { method: 'POST', accessToken, body: { requestId } });
}

export async function resalePayment(listingId: string, accessToken: string, signal?: AbortSignal) {
  return await requestJson<TicketPaymentInterface | null>(`/resale/${listingId}/payment`, { accessToken, signal }) ?? null;
}
