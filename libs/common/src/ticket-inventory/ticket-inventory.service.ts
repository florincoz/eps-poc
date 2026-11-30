import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { createClient } from '@redis/client';
import type { InventoryTierInterface } from './interfaces/inventory-tier.interface';
import type { TicketHoldLineInterface } from './interfaces/ticket-hold-line.interface';
import type { TicketHoldWindowInterface } from './interfaces/ticket-hold-window.interface';
import type { TicketHoldInterface } from './interfaces/ticket-hold.interface';
import {
  availableInventoryScript,
  dueHoldsScript,
  holdWindowScript,
  reserveInventoryScript,
  seedInventoryScript,
  updateHoldScript,
} from './ticket-inventory.scripts';

const checkoutWindow = { holdMilliseconds: 600_000, cooldownMilliseconds: 120_000 };
const paymentGraceMilliseconds = 120_000;
const scriptHashes = new Map([
  availableInventoryScript, dueHoldsScript, holdWindowScript, reserveInventoryScript, seedInventoryScript, updateHoldScript,
].map((script) => [script, createHash('sha1').update(script).digest('hex')]));

@Injectable()
export class TicketInventoryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TicketInventoryService.name);
  private readonly client = createClient({
    url: process.env.REDIS_URL?.trim() || `redis://127.0.0.1:${process.env.REDIS_PORT || 6379}`,
    disableOfflineQueue: true,
    commandsQueueMaxLength: 4_000,
    commandOptions: { timeout: 2_000 },
    socket: { connectTimeout: 1_000 },
  });
  private loggedDisconnect = false;

  onModuleInit(): void {
    this.client.on('error', () => {
      if (!this.loggedDisconnect) this.logger.warn('Redis connection failed. Ticket inventory is temporarily unavailable.');
      this.loggedDisconnect = true;
    });
    this.client.on('ready', () => { this.loggedDisconnect = false; });
    void this.client.connect().catch(() => undefined);
  }

  onModuleDestroy(): void {
    if (this.client.isOpen) this.client.destroy();
  }

  get isReady(): boolean {
    return this.client.isReady;
  }

  async seed(inventoryId: string, tiers: InventoryTierInterface[]): Promise<void> {
    await this.run(seedInventoryScript, this.keys(inventoryId), [JSON.stringify(tiers.map((tier) => ({
      ...tier,
      saleStartsAt: tier.saleStartsAt.getTime(),
      saleEndsAt: tier.saleEndsAt.getTime(),
    })))]);
  }

  async availability(inventoryId: string, tierIds: string[]): Promise<number[]> {
    return (await this.run(availableInventoryScript, this.keys(inventoryId), tierIds)).map(Number);
  }

  async holdWindow(inventoryId: string, customerId: string): Promise<TicketHoldWindowInterface> {
    const keys = [...this.keys(inventoryId), this.windowKey(inventoryId, customerId)];
    const [serverTime, holdUntil, retryAt] = await this.run(holdWindowScript, keys, []);
    return {
      serverTime: Number(serverTime),
      holdUntil: holdUntil ? Number(holdUntil) : null,
      retryAt: retryAt ? Number(retryAt) : null,
    };
  }

  async reserve(
    inventoryId: string,
    customerId: string,
    holdId: string,
    items: TicketHoldLineInterface[],
    accountLimit: number,
    timing = checkoutWindow,
  ): Promise<TicketHoldInterface> {
    const lines = items.map(({ tierId, quantity }) => ({ tierId: tierId.toLowerCase(), quantity }))
      .sort((first, second) => first.tierId.localeCompare(second.tierId));
    if (!lines.length || lines.length > 20 || lines.some(({ tierId, quantity }, index) =>
      !Number.isInteger(quantity) || quantity <= 0 || quantity > 20 || tierId === lines[index - 1]?.tierId)) {
      throw new BadRequestException('Select each ticket tier once with a valid quantity');
    }
    const member = `${customerId}:${holdId}`;
    const prefix = this.prefix(inventoryId);
    const keys = [...this.keys(inventoryId, member), `${prefix}:rate:${customerId}`, this.windowKey(inventoryId, customerId)];
    const result = await this.run(reserveInventoryScript, keys, [
      member, customerId, holdId, JSON.stringify(lines), String(accountLimit),
      String(timing.holdMilliseconds), String(timing.cooldownMilliseconds),
    ]);
    return this.parseHold(result);
  }

  get(inventoryId: string, customerId: string, holdId: string) {
    return this.update(inventoryId, customerId, holdId, 'read');
  }

  cancel(inventoryId: string, customerId: string, holdId: string) {
    return this.update(inventoryId, customerId, holdId, 'cancel');
  }

  beginPayment(inventoryId: string, customerId: string, holdId: string, grace = paymentGraceMilliseconds, intentId = '') {
    return this.update(inventoryId, customerId, holdId, 'begin', String(grace), intentId);
  }

  commit(inventoryId: string, customerId: string, holdId: string, paymentId: string, intentId = '') {
    return this.update(inventoryId, customerId, holdId, 'commit', paymentId, intentId);
  }

  restorePayment(inventoryId: string, customerId: string, holdId: string, intentId: string) {
    return this.update(inventoryId, customerId, holdId, 'restore', '', intentId);
  }

  refundPayment(inventoryId: string, customerId: string, holdId: string, paymentId: string, intentId: string) {
    return this.update(inventoryId, customerId, holdId, 'refund', paymentId, intentId);
  }

  async expireDue(inventoryId: string, batchSize = 100): Promise<TicketHoldInterface[]> {
    const due = await this.run(dueHoldsScript, this.keys(inventoryId), [String(batchSize)]);
    const holds = await Promise.all(due.map(async (member) => {
      const [customerId, holdId] = member.split(':');
      try {
        return await this.update(inventoryId, customerId, holdId, 'sweep');
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
        return null;
      }
    }));
    return holds.filter((hold): hold is TicketHoldInterface => hold?.status === 'expired');
  }

  private prefix(inventoryId: string): string {
    return `eps:tickets:{${inventoryId}}`;
  }

  private windowKey(inventoryId: string, customerId: string): string {
    return `${this.prefix(inventoryId)}:window:${customerId}`;
  }

  private keys(inventoryId: string, member?: string): string[] {
    const prefix = this.prefix(inventoryId);
    const keys = [`${prefix}:stock`, `${prefix}:deadlines`];
    if (member) keys.push(`${prefix}:hold:${member}`);
    return keys;
  }

  private async update(inventoryId: string, customerId: string, holdId: string, action: string, value = '', intentId = '') {
    const member = `${customerId}:${holdId}`;
    const result = await this.run(updateHoldScript, this.keys(inventoryId, member), [member, customerId, holdId, action, value, intentId]);
    return this.parseHold(result);
  }

  private parseHold([encoded, now]: string[]): TicketHoldInterface {
    const { id, status, items, currency, totalMinor, expiresAt } = JSON.parse(encoded) as TicketHoldInterface;
    return { id, status, items, currency, totalMinor, expiresAt, serverTime: Number(now) };
  }

  private async run(script: string, keys: string[], args: string[]): Promise<string[]> {
    let response: string[];
    try {
      const options = { keys, arguments: args };
      try {
        response = await this.client.evalSha(scriptHashes.get(script)!, options) as string[];
      } catch (error) {
        if (!(error instanceof Error && error.message.startsWith('NOSCRIPT'))) throw error;
        response = await this.client.eval(script, options) as string[];
      }
    } catch {
      throw new ServiceUnavailableException('Ticket inventory is temporarily unavailable');
    }

    const [status, ...values] = response;
    switch (status) {
      case 'OK': return values;
      case 'NOT_FOUND': throw new NotFoundException('Ticket hold not found');
      case 'UNKNOWN_TIER': throw new BadRequestException('Ticket tier not found for this event');
      case 'REQUEST_CONFLICT': throw new ConflictException('This hold ID was already used with a different cart');
      case 'STATE_CONFLICT': throw new ConflictException('The ticket hold is in a different state');
      case 'SALE_CLOSED': throw new ConflictException('One of these ticket tiers is outside its sale window');
      case 'SOLD_OUT': throw new ConflictException('There are not enough tickets left in one of these tiers');
      case 'ACCOUNT_LIMIT': throw new ConflictException('This cart exceeds your ticket limit for the event');
      case 'HOLD_COOLDOWN': {
        const [seconds] = values;
        throw new ConflictException(`Your ticket hold window ended. Try again in ${seconds} ${seconds === '1' ? 'second' : 'seconds'}.`);
      }
      case 'RATE_LIMIT': throw new HttpException('Too many ticket hold attempts', HttpStatus.TOO_MANY_REQUESTS);
      default: throw new ServiceUnavailableException('Ticket inventory is temporarily unavailable');
    }
  }
}
