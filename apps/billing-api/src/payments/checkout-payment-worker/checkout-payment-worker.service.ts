import { TicketInventoryService } from '@eps-nibiru/common';
import {
  CheckoutPaymentRepository, PaymentProviderRepository, PaymentWebhookRepository, TicketPaymentRepository, TicketResaleRepository,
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
    private readonly resale: TicketResaleRepository,
    private readonly webhooks: PaymentWebhookRepository,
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
      case 'reconciling': return this.reconcile(job, manager);
      case 'captured': return this.settle(job, manager);
    }
  }

  private async begin(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    if (!job.resaleListingId) {
      const hold = await this.withHold(() => this.inventory.beginPayment(job.inventoryId, job.customerId, job.holdId, undefined, job.id));
      if (hold?.status !== 'processing') return this.fail(job, manager, 'Your ticket hold ended before payment could start.');
    }
    await this.checkouts.transition(job.id, 'routing', manager);
  }

  private async route(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    if (!job.resaleListingId) {
      const hold = await this.withHold(() => this.inventory.get(job.inventoryId, job.customerId, job.holdId));
      if (hold?.status !== 'processing') return this.fail(job, manager, 'Your ticket hold has ended.');
    }

    const attempt = await this.providers.startAttempt(job.id, manager);
    if (!attempt) {
      return this.fail(job, manager, 'Payment is temporarily unavailable. Please try again.', true);
    }
    await this.checkouts.transition(job.id, 'authorizing', manager, { attemptId: attempt.id, delayMs: attempt.latencyMs });
  }

  private async resolveAttempt(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const attempt = await this.providers.findAttempt(job.attemptId!, manager);
    const received = await this.webhooks.findOutcome(attempt.id, manager);
    if (!received && attempt.mode === 'timeout_after_charge') {
      await this.providers.reportAttempt(attempt, true, true, manager);
      return this.checkouts.transition(job.id, 'reconciling', manager, { attemptId: attempt.id, delayMs: attempt.verificationDelayMs });
    }

    const outcome = received ?? (attempt.mode === 'healthy' ? 'succeeded' : attempt.mode === 'decline' ? 'failed' : 'unavailable');
    if (!received) {
      await this.webhooks.recordSimulated(attempt.providerCode, { attemptId: attempt.id, outcome }, manager);
    }
    await this.providers.reportAttempt(attempt, outcome === 'failed' ? null : outcome === 'unavailable', outcome === 'succeeded', manager);

    if (outcome === 'failed') return this.fail(job, manager, 'The payment was declined.', true);
    return this.checkouts.transition(job.id, outcome === 'succeeded' ? 'captured' : 'routing', manager, { attemptId: attempt.id });
  }

  private async reconcile(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const attempt = await this.providers.findAttempt(job.attemptId!, manager);
    // The mock status lookup reads the persisted capture from the original provider.
    if (!attempt.capturedAt) throw new Error('The mock provider has no capture receipt');
    if (!(await this.webhooks.findOutcome(attempt.id, manager))) {
      await this.webhooks.recordSimulated(attempt.providerCode, { attemptId: attempt.id, outcome: 'succeeded' }, manager);
    }
    return this.checkouts.transition(job.id, 'captured', manager, { attemptId: attempt.id });
  }

  private async settle(job: CheckoutPaymentInterface, manager: EntityManager): Promise<void> {
    const attempt = await this.providers.findAttempt(job.attemptId!, manager);
    if (!attempt.capturedAt) throw new Error('The mock provider has no capture receipt');
    if (job.resaleListingId) {
      if (await this.resale.transfer(job, manager)) {
        return this.checkouts.transition(job.id, 'paid', manager, { attemptId: attempt.id });
      }
      await this.resale.releasePayment(job, manager);
      await this.providers.refundAttempt(attempt.id, manager);
      return this.checkouts.transition(job.id, 'refunded', manager, {
        attemptId: attempt.id, message: 'The resale could not be completed. Your payment was refunded.',
      });
    }
    const issuable = await this.checkouts.lockIssuableTiers(job, manager);
    const ticketCount = job.items.reduce((total, item) => total + item.quantity, 0);
    const amountMinor = Number(job.amountMinor);
    const payment = await this.ledger.recordPayment({
      eventId: job.eventId, source: `mock-checkout-${attempt.providerCode}`, externalPaymentId: attempt.id,
      currency: job.currency, ticketCount, amountMinor, paidAt: attempt.capturedAt,
    }, manager);

    if (payment && issuable) {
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
      attemptId: attempt.id, message: 'Your tickets could not be issued. Your payment was refunded.',
    });
  }

  private async fail(job: CheckoutPaymentInterface, manager: EntityManager, message: string, restore = false): Promise<void> {
    if (restore) {
      if (job.resaleListingId) await this.resale.releasePayment(job, manager);
      else await this.withHold(() => this.inventory.restorePayment(job.inventoryId, job.customerId, job.holdId, job.id));
    }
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
