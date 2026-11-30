import type { PaymentProviderSettingsInterface } from './payment-provider-settings.interface';

export interface PaymentProviderAnalyticsInterface {
  providers: PaymentProviderSettingsInterface[];
  outcomes: { code: string; outcomes: number; failures: number; declines: number; sampleOutcomes: number; sampleFailures: number }[];
  failures: { providerCode: string; mode: string; count: number }[];
  circuitEvents: { id: string; providerCode: string; action: string; attempts: number | null; failures: number | null; occurredAt: string }[];
  reroutes: number;
}
