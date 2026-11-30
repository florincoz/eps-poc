import { paymentProviderModes, type PaymentProviderInterface } from '@eps-nibiru/eps-db';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdatePaymentProviderDto {
  @IsBoolean()
  enabled!: boolean;

  @IsIn(paymentProviderModes)
  mode!: PaymentProviderInterface['mode'];

  @IsInt()
  @Min(100)
  @Max(10000)
  latencyMs!: number;

  @IsOptional() @IsInt() @Min(1) @Max(100)
  failureThresholdPercent?: number;

  @IsOptional() @IsInt() @Min(5) @Max(3600)
  failureWindowSeconds?: number;

  @IsOptional() @IsInt() @Min(1) @Max(10000)
  minimumOutcomes?: number;

  @IsOptional() @IsInt() @Min(1) @Max(3600)
  cooldownSeconds?: number;

  @IsOptional() @IsInt() @Min(100) @Max(30000)
  verificationDelayMs?: number;
}
