import { TicketCredentialsService } from '@eps-nibiru/common';
import { TicketResaleRepository } from '@eps-nibiru/eps-db';
import { Injectable } from '@nestjs/common';
import { CustomerTicketPaymentService } from '../../checkout/customer-ticket-payment/customer-ticket-payment.service';

@Injectable()
export class TicketWalletService {
  constructor(
    private readonly tickets: TicketResaleRepository,
    private readonly credentials: TicketCredentialsService,
    private readonly payments: CustomerTicketPaymentService,
  ) {}

  async list(customerId: string) {
    return (await this.tickets.wallet(customerId)).map((ticket) => ({
      ...ticket,
      ...(ticket.redeemed || ticket.expiresAt.getTime() <= Date.now()
        ? { credential: null, seed: null }
        : this.credentials.issue(ticket.id, ticket.eventId, ticket.version, ticket.expiresAt.getTime())),
    }));
  }

  marketplace(eventId?: string, after?: string, customerId?: string, listingId?: string) {
    return this.tickets.list(eventId, after, customerId, listingId);
  }

  offer(ticketId: string, customerId: string, priceMinor: number, expectedFeeBasisPoints?: number) {
    return this.tickets.offer(ticketId, customerId, priceMinor, expectedFeeBasisPoints);
  }

  cancel(listingId: string, customerId: string) {
    return this.tickets.cancel(listingId, customerId);
  }

  async pay(listingId: string, customerId: string, requestId: string) {
    return this.payments.describe(await this.tickets.reserve(listingId.toLowerCase(), customerId, requestId));
  }

  async payment(listingId: string, customerId: string) {
    const payment = await this.tickets.payment(listingId, customerId);
    return payment ? this.payments.describe(payment) : null;
  }
}
