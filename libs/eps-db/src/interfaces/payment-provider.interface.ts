export const paymentProviderModes = [
  'healthy', 'unavailable', 'rate_limited', 'timeout_before_charge', 'timeout_after_charge', 'decline',
] as const;

export interface PaymentProviderInterface {
  code: string;
  name: string;
  priority: number;
  enabled: boolean;
  mode: typeof paymentProviderModes[number];
  latencyMs: number;
  failureThresholdPercent: number;
  failureWindowSeconds: number;
  minimumOutcomes: number;
  cooldownSeconds: number;
  verificationDelayMs: number;
  openUntil: Date | null;
  probeId: string | null;
  probeUntil: Date | null;
  sampleSince: Date | null;
}
