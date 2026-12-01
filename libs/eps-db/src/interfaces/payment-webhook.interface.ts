export const paymentWebhookOutcomes = ['succeeded', 'failed', 'unavailable'] as const;

export interface PaymentWebhookInterface {
  attemptId: string;
  outcome: typeof paymentWebhookOutcomes[number];
}
