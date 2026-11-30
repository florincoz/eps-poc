import { TicketPaymentError, TicketPaymentRepository } from '@eps-nibiru/eps-db';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { RecordTicketPaymentDto } from '../dtos/record-ticket-payment.dto';
import type { RecordTicketRefundDto } from '../dtos/record-ticket-refund.dto';

@Injectable()
export class TicketPaymentsService {
  constructor(private readonly payments: TicketPaymentRepository) {}

  recordPayment(input: RecordTicketPaymentDto) {
    const paidAt = this.completedAt(input.paidAt);
    return this.record(() => this.payments.recordPayment({ ...input, paidAt }), 'Event');
  }

  recordRefund(paymentId: string, input: RecordTicketRefundDto) {
    const refundedAt = this.completedAt(input.refundedAt);
    return this.record(() => this.payments.recordRefund(paymentId, { ...input, refundedAt }), 'Payment');
  }

  private completedAt(value: string): Date {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp) || timestamp > Date.now()) {
      throw new BadRequestException('Use a valid completion timestamp in the past');
    }
    return new Date(timestamp);
  }

  private async record<T>(write: () => Promise<T | null>, resource: string): Promise<T> {
    try {
      const recorded = await write();
      if (recorded === null) {
        throw new NotFoundException(`${resource} not found`);
      }
      return recorded;
    } catch (error) {
      if (error instanceof TicketPaymentError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }
}
