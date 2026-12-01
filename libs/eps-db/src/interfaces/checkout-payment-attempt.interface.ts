import type { PaymentProviderInterface } from './payment-provider.interface';

export interface CheckoutPaymentAttemptInterface {
  id: string;
  providerCode: string;
  mode: PaymentProviderInterface['mode'];
  capturedAt: Date | null;
  reportedAt: Date | null;
  technicalFailure: boolean | null;
  verificationDelayMs: number;
}
