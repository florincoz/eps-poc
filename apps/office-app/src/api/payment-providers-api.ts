import { requestJson } from './api-client';
import type { PaymentProviderSettingsInterface } from './interfaces/payment-provider-settings.interface';
import type { PaymentProviderAnalyticsInterface } from './interfaces/payment-provider-analytics.interface';

export function getPaymentProviders(accessToken: string, signal?: AbortSignal) {
  return requestJson<PaymentProviderSettingsInterface[]>('/billing/payment-providers', { accessToken, signal });
}

export function updatePaymentProvider(
  code: string, accessToken: string, settings: Omit<PaymentProviderSettingsInterface, 'code' | 'name' | 'priority' | 'circuit' | 'openUntil'>,
) {
  return requestJson<PaymentProviderSettingsInterface>(`/billing/payment-providers/${encodeURIComponent(code)}`, {
    accessToken, method: 'PUT', body: settings,
  });
}

export function getPaymentProviderAnalytics(accessToken: string) {
  return requestJson<PaymentProviderAnalyticsInterface>('/analytics/payment-providers', { accessToken });
}
