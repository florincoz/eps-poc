import type { PaymentProviderInterface } from './payment-provider.interface';

export interface CheckoutPaymentAttemptInterface {
  id: string;
  providerCode: string;
  mode: PaymentProviderInterface['mode'];
  capturedAt: Date | null;
  verificationDelayMs: number;
}
