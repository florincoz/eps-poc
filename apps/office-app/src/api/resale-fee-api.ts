import { requestJson } from './api-client';
import type { ResaleFeeSettingsInterface } from './interfaces/resale-fee-settings.interface';

const resaleFeePath = '/billing/resale-fee';

export function getResaleFee(accessToken: string, signal?: AbortSignal) {
  return requestJson<ResaleFeeSettingsInterface>(resaleFeePath, { accessToken, signal });
}

export function updateResaleFee(accessToken: string, rateBasisPoints: number) {
  return requestJson<ResaleFeeSettingsInterface>(resaleFeePath, {
    method: 'PUT', accessToken, body: { rateBasisPoints },
  });
}
