import { randomUUID } from 'node:crypto';
import { TicketInventoryService } from '@eps-nibiru/common';
import { EventStatusEnum, TicketTierRepository } from '@eps-nibiru/eps-db';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { TicketTierDto } from '../dtos/ticket-tier.dto';

@Injectable()
export class ManageTicketTiersService {
  constructor(
    private readonly repository: TicketTierRepository,
    private readonly inventory: TicketInventoryService,
  ) {}

  async get(eventId: string, merchantId: string) {
    const event = await this.requireEvent(eventId, merchantId);
    return { enabled: Boolean(event.inventoryId), tiers: await this.repository.listTiers(eventId) };
  }

  async replace(eventId: string, merchantId: string, input: TicketTierDto[]) {
    const tiers = input.map((tier) => ({
      ...tier, saleStartsAt: new Date(tier.saleStartsAt), saleEndsAt: new Date(tier.saleEndsAt),
    }));
    if (tiers.some(({ saleStartsAt, saleEndsAt }) => !(saleStartsAt < saleEndsAt))) {
      throw new BadRequestException('The end of each sale window must be after its start');
    }
    if (new Set(tiers.map(({ currency }) => currency)).size > 1) {
      throw new BadRequestException('All ticket tiers must use the same currency');
    }
    return this.repository.withSetupTransaction(async (manager) => {
      const event = await this.requireEvent(eventId, merchantId, manager);
      if (event.inventoryId) throw new ConflictException('Ticket tiers are locked after sales have been enabled');
      await this.repository.replaceTiers(eventId, tiers, manager);
      return { enabled: false, tiers: await this.repository.listTiers(eventId, manager) };
    });
  }

  async open(eventId: string, merchantId: string) {
    return this.repository.withSetupTransaction(async (manager) => {
      const event = await this.requireEvent(eventId, merchantId, manager);
      if (event.status !== EventStatusEnum.Published) throw new ConflictException('Publish the event before enabling paid sales');
      const tiers = await this.repository.listTiers(eventId, manager);
      if (!tiers.length) throw new ConflictException('Add at least one ticket tier before enabling paid sales');
      if (!event.inventoryId) {
        const inventoryId = randomUUID();
        await this.inventory.seed(inventoryId, tiers);
        await this.repository.enableSales(eventId, inventoryId, manager);
      }
      return { enabled: true, tiers };
    });
  }

  private async requireEvent(eventId: string, merchantId: string, manager?: EntityManager) {
    const event = await this.repository.findMerchantEvent(eventId, merchantId, manager);
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }
}
