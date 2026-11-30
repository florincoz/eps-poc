import { PaymentProviderRepository, type PaymentProviderInterface } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { UpdatePaymentProviderDto } from '../dtos/update-payment-provider.dto';

@Injectable()
export class PaymentProvidersService {
  constructor(private readonly providers: PaymentProviderRepository) {}

  async list() {
    return (await this.providers.list()).map((provider) => this.describe(provider));
  }

  async update(code: string, input: UpdatePaymentProviderDto) {
    const provider = await this.providers.update(code, input);
    if (!provider) throw new NotFoundException('Mock payment provider not found');
    return this.describe(provider);
  }

  async analytics() {
    const [providers, activity] = await Promise.all([this.list(), this.providers.analytics()]);
    return { providers, ...activity };
  }

  private describe({ probeId, probeUntil, sampleSince, ...provider }: PaymentProviderInterface) {
    const { openUntil } = provider;
    const circuit = !openUntil ? 'closed' : openUntil.getTime() > Date.now() ? 'open' : 'half-open';
    return { ...provider, circuit };
  }
}
