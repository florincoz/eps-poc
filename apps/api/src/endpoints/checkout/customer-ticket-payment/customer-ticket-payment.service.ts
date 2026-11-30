import { TicketInventoryService } from '@eps-nibiru/common';
import { CheckoutPaymentRepository, TicketTierRepository, type CheckoutPaymentInterface } from '@eps-nibiru/eps-db';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class CustomerTicketPaymentService {
  constructor(
    private readonly checkouts: CheckoutPaymentRepository,
    private readonly tiers: TicketTierRepository,
    private readonly inventory: TicketInventoryService,
  ) {}

  async start(eventId: string, customerId: string, holdId: string, requestId: string) {
    const checkout = await this.checkouts.start(eventId.toLowerCase(), customerId, holdId.toLowerCase(), requestId, async (manager) => {
      const inventoryId = await this.tiers.findInventoryId(eventId, true, manager);
      if (!inventoryId) throw new NotFoundException('Paid ticket sales are not available for this event');
      const hold = await this.inventory.get(inventoryId, customerId, holdId.toLowerCase());
      if (hold.status !== 'active') throw new ConflictException('This ticket hold is no longer available for payment');
      return { inventoryId, ...hold };
    });
    if (checkout.state === 'queued') {
      try {
        await this.inventory.beginPayment(checkout.inventoryId, customerId, checkout.holdId, undefined, checkout.id);
      } catch (error) {
        if (!(error instanceof ConflictException || error instanceof NotFoundException)) throw error;
      }
    }
    return this.describe(checkout);
  }

  async find(eventId: string, customerId: string, holdId: string) {
    const checkout = await this.checkouts.findLatest(eventId, customerId, holdId);
    return checkout ? this.describe(checkout) : null;
  }

  private async describe(checkout: CheckoutPaymentInterface) {
    const { state, id, message } = checkout;
    const status = state === 'paid' || state === 'failed' || state === 'refunded' ? state : 'processing';
    return {
      id, status, message,
      verifying: state === 'reconciling',
      ...await this.checkouts.receipt(checkout),
    };
  }
}
