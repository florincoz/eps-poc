import { requestJson } from './api-client';
import type { PublicTicketTiersInterface } from './interfaces/public-ticket-tiers.interface';
import type { TicketHoldWindowInterface } from './interfaces/ticket-hold-window.interface';
import type { TicketHoldInterface } from './interfaces/ticket-hold.interface';
import type { TicketPaymentInterface } from './interfaces/ticket-payment.interface';

export function getTicketTiers(eventId: string, signal?: AbortSignal) {
  return requestJson<PublicTicketTiersInterface>(`/events/${eventId}/ticket-tiers`, { signal });
}

export function getTicketHoldWindow(eventId: string, accessToken: string, signal?: AbortSignal) {
  return requestJson<TicketHoldWindowInterface>(`/events/${eventId}/ticket-hold-window`, { accessToken, signal });
}

export function getTicketHold(eventId: string, holdId: string, accessToken: string, signal?: AbortSignal) {
  return requestJson<TicketHoldInterface>(`/events/${eventId}/ticket-holds/${holdId}`, { accessToken, signal });
}

export function reserveTickets(
  eventId: string,
  holdId: string,
  accessToken: string,
  items: { tierId: string; quantity: number }[],
) {
  return requestJson<TicketHoldInterface>(`/events/${eventId}/ticket-holds/${holdId}`, {
    method: 'PUT', accessToken, body: { items },
  });
}

export function cancelTicketHold(eventId: string, holdId: string, accessToken: string) {
  return requestJson<TicketHoldInterface>(`/events/${eventId}/ticket-holds/${holdId}`, { method: 'DELETE', accessToken });
}

export function startTicketPayment(eventId: string, holdId: string, accessToken: string, requestId: string) {
  return requestJson<TicketPaymentInterface>(`/events/${eventId}/ticket-holds/${holdId}/payment`, {
    method: 'POST', accessToken, body: { requestId },
  });
}

export async function getTicketPayment(eventId: string, holdId: string, accessToken: string, signal?: AbortSignal) {
  return await requestJson<TicketPaymentInterface | null>(`/events/${eventId}/ticket-holds/${holdId}/payment`, {
    accessToken, signal,
  }) ?? null;
}
