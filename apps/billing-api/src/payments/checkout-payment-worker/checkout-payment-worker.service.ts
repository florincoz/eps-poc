import { TicketInventoryService } from '@eps-nibiru/common';
import {
  CheckoutPaymentRepository, PaymentProviderRepository, TicketPaymentRepository,
  type CheckoutPaymentInterface,
} from '@eps-nibiru/eps-db';
import { ConflictException, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

@Injectable()
export class CheckoutPaymentWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CheckoutPaymentWorkerService.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;

  constructor(
    private readonly checkouts: CheckoutPaymentRepository,
    private readonly providers: PaymentProviderRepository,
    private readonly ledger: TicketPaymentRepository,
    private readonly inventory: TicketInventoryService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      if (!this.running && this.inventory.isReady) {
        this.running = this.processBatch().finally(() => { this.running = undefined; });
      }
    }, 250).unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running;
  }

  private async processBatch(): Promise<void> {
    for (let index = 0; index < 24; index += 1) {
      try {
        if (!(await this.checkouts.processNext((job, manager) => this.advance(job, manager)))) return;
      } catch (error) {
        this.logger.warn(`Checkout payment processing will retry. ${error instanceof Error ? error.message : ''}`);
        return;
      }
    }
  }

  private async advance(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    switch (job.state) {
      case 'queued': return this.begin(job, manager);
      case 'routing': return this.route(job, manager);
      case 'authorizing': return this.resolveAttempt(job, manager);
      case 'reconciling':
        // The mock status lookup reads the persisted capture from the original provider.
        return this.checkouts.transition(job.id, 'captured', manager, { attemptId: job.attemptId });
      case 'captured': return this.settle(job, manager);
    }
  }

  private async begin(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const hold = await this.withHold(() => this.inventory.beginPayment(job.inventoryId, job.customerId, job.holdId, undefined, job.id));
    if (hold?.status !== 'processing') return this.fail(job, manager, 'Your ticket hold ended before payment could start.');
    await this.checkouts.transition(job.id, 'routing', manager);
  }

  private async route(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const hold = await this.withHold(() => this.inventory.get(job.inventoryId, job.customerId, job.holdId));
    if (hold?.status !== 'processing') return this.fail(job, manager, 'Your ticket hold has ended.');

    const attempt = await this.providers.startAttempt(job.id, manager);
    if (!attempt) {
      await this.withHold(() => this.inventory.restorePayment(job.inventoryId, job.customerId, job.holdId, job.id));
      return this.fail(job, manager, 'Payment providers are temporarily unavailable. Try again while your tickets are held.');
    }
    await this.checkouts.transition(job.id, 'authorizing', manager, { attemptId: attempt.id, delayMs: attempt.latencyMs });
  }

  private async resolveAttempt(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const attempt = await this.providers.findAttempt(job.attemptId!, manager);
    const captured = attempt.mode === 'healthy' || attempt.mode === 'timeout_after_charge';
    const technicalFailure = attempt.mode === 'decline' ? null : attempt.mode !== 'healthy';
    await this.providers.reportAttempt(attempt, technicalFailure, captured, manager);

    if (attempt.mode === 'decline') {
      await this.withHold(() => this.inventory.restorePayment(job.inventoryId, job.customerId, job.holdId, job.id));
      return this.fail(job, manager, 'The mock payment was declined.');
    }
    if (attempt.mode === 'timeout_after_charge') {
      await this.checkouts.transition(job.id, 'reconciling', manager, { attemptId: attempt.id, delayMs: attempt.verificationDelayMs });
    } else {
      await this.checkouts.transition(job.id, captured ? 'captured' : 'routing', manager, { attemptId: attempt.id });
    }
  }

  private async settle(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const attempt = await this.providers.findAttempt(job.attemptId!, manager);
    if (!attempt.capturedAt) throw new Error('The mock provider has no capture receipt');
    const ticketCount = job.items.reduce((total, item) => total + item.quantity, 0);
    const amountMinor = Number(job.amountMinor);
    const payment = await this.ledger.recordPayment({
      eventId: job.eventId, source: `mock-checkout-${attempt.providerCode}`, externalPaymentId: attempt.id,
      currency: job.currency, ticketCount, amountMinor, paidAt: attempt.capturedAt,
    }, manager);

    if (payment && await this.checkouts.lockIssuableTiers(job, manager)) {
      const hold = await this.withHold(() => this.inventory.commit(job.inventoryId, job.customerId, job.holdId, attempt.id, job.id));
      if (hold?.status === 'committed') {
        await this.checkouts.issueTickets(job, manager);
        return this.checkouts.transition(job.id, 'paid', manager, { attemptId: attempt.id });
      }
    }

    await this.withHold(() => this.inventory.refundPayment(job.inventoryId, job.customerId, job.holdId, attempt.id, job.id));
    await this.providers.refundAttempt(attempt.id, manager);
    if (payment) {
      await this.ledger.recordRefund(payment.id, {
        externalRefundId: attempt.id, refundedTickets: ticketCount, amountMinor,
        refundedAt: new Date(Math.max(Date.now(), attempt.capturedAt.getTime())),
      }, manager);
    }
    await this.checkouts.transition(job.id, 'refunded', manager, {
      attemptId: attempt.id, message: 'Your tickets could not be issued. The mock payment was refunded.',
    });
  }

  private fail(job: CheckoutPaymentInterface, manager: EntityManager, message: string): Promise<void> {
    return this.checkouts.transition(job.id, 'failed', manager, { attemptId: job.attemptId, message });
  }

  private async withHold<T>(work: () => Promise<T>): Promise<T | null> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) return null;
      throw error;
    }
  }
}
