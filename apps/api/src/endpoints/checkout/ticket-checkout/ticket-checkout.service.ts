import { TicketInventoryService } from '@eps-nibiru/common';
import { TicketTierRepository } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { ReserveTicketHoldDto } from '../dtos/reserve-ticket-hold.dto';

@Injectable()
export class TicketCheckoutService {
  private readonly accountLimit = Number(process.env.TICKETING_ACCOUNT_LIMIT ?? 4);

  constructor(
    private readonly tiers: TicketTierRepository,
    private readonly inventory: TicketInventoryService,
  ) {
    if (!Number.isInteger(this.accountLimit) || this.accountLimit < 1 || this.accountLimit > 20) {
      throw new Error('TICKETING_ACCOUNT_LIMIT must be an integer from 1 to 20');
    }
  }

  async listTiers(eventId: string) {
    const inventoryId = await this.requireInventory(eventId);
    const tiers = await this.tiers.listTiers(eventId);
    const availability = await this.inventory.availability(inventoryId, tiers.map(({ id }) => id));
    return { tiers: tiers.map((tier, index) => ({ ...tier, available: availability[index] })), accountLimit: this.accountLimit };
  }

  async reserve(eventId: string, customerId: string, holdId: string, input: ReserveTicketHoldDto) {
    return this.inventory.reserve(
      await this.requireInventory(eventId), customerId, holdId.toLowerCase(), input.items, this.accountLimit,
    );
  }

  async holdWindow(eventId: string, customerId: string) {
    return this.inventory.holdWindow(await this.requireInventory(eventId), customerId);
  }

  async get(eventId: string, customerId: string, holdId: string) {
    return this.inventory.get(await this.requireInventory(eventId, false), customerId, holdId.toLowerCase());
  }

  async cancel(eventId: string, customerId: string, holdId: string) {
    return this.inventory.cancel(await this.requireInventory(eventId, false), customerId, holdId.toLowerCase());
  }

  private async requireInventory(eventId: string, publishedOnly = true): Promise<string> {
    const inventoryId = await this.tiers.findInventoryId(eventId, publishedOnly);
    if (!inventoryId) throw new NotFoundException('Paid ticket sales are not available for this event');
    return inventoryId;
  }
}
