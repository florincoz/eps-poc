import { paymentWebhookOutcomes, type PaymentWebhookInterface } from '@eps-nibiru/eps-db';
import { IsIn, IsUUID } from 'class-validator';

export class PaymentWebhookDto implements PaymentWebhookInterface {
  @IsUUID()
  attemptId!: string;

  @IsIn(paymentWebhookOutcomes)
  outcome!: PaymentWebhookInterface['outcome'];
}
