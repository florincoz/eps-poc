export interface PaymentProviderSettingsInterface {
  code: string;
  name: string;
  priority: number;
  enabled: boolean;
  mode: 'healthy' | 'unavailable' | 'rate_limited' | 'timeout_before_charge' | 'timeout_after_charge' | 'decline';
  latencyMs: number;
  failureThresholdPercent: number;
  failureWindowSeconds: number;
  minimumOutcomes: number;
  cooldownSeconds: number;
  verificationDelayMs: number;
  circuit: 'closed' | 'open' | 'half-open';
  openUntil: string | null;
}
