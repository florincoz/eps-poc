import { TicketInventoryService } from '@eps-nibiru/common';
import { TicketTierRepository } from '@eps-nibiru/eps-db';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

@Injectable()
export class ExpireTicketHoldsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ExpireTicketHoldsService.name);
  private readonly failedInventories = new Set<string>();
  private timer?: NodeJS.Timeout;
  private sweeping = false;

  constructor(
    private readonly tiers: TicketTierRepository,
    private readonly inventory: TicketInventoryService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.sweep(), 1_000).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async sweep(): Promise<void> {
    if (this.sweeping || !this.inventory.isReady) return;
    this.sweeping = true;
    try {
      for (const inventoryId of await this.tiers.listInventoryIds()) {
        try {
          for (let batch = 0; batch < 4; batch += 1) {
            const expired = await this.inventory.expireDue(inventoryId);
            if (expired.length < 100) break;
          }
          this.failedInventories.delete(inventoryId);
        } catch {
          if (!this.failedInventories.has(inventoryId)) this.logger.warn(`Could not expire holds for inventory ${inventoryId}`);
          this.failedInventories.add(inventoryId);
        }
      }
    } catch (error) {
      this.logger.error('Could not list ticket inventories for expiration', error);
    } finally {
      this.sweeping = false;
    }
  }
}
