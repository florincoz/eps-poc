import { requestJson } from './api-client';
import type { TicketFeeSettingsInterface } from './interfaces/ticket-fee-settings.interface';

export type TicketFeeScope = 'events' | 'organizers';

function feePath(scope: TicketFeeScope, id: string) {
  return `/billing/${scope}/${encodeURIComponent(id)}/fee`;
}

export function getTicketFee(scope: TicketFeeScope, id: string, accessToken: string, signal: AbortSignal) {
  return requestJson<TicketFeeSettingsInterface>(feePath(scope, id), { accessToken, signal });
}

export function updateTicketFee(
  scope: TicketFeeScope, id: string, accessToken: string,
  body: { currency: string; perTicketMinor: number } | null,
) {
  return requestJson<TicketFeeSettingsInterface>(feePath(scope, id), {
    accessToken,
    method: body === null ? 'DELETE' : 'PUT',
    body: body ?? undefined,
  });
}
