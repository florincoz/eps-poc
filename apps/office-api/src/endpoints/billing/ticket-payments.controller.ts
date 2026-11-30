import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { RecordTicketPaymentDto } from './dtos/record-ticket-payment.dto';
import { RecordTicketRefundDto } from './dtos/record-ticket-refund.dto';
import { TicketPaymentsService } from './ticket-payments/ticket-payments.service';

@Controller('billing/ticket-payments')
export class TicketPaymentsController {
  constructor(private readonly payments: TicketPaymentsService) {}

  @Post()
  @RequireOfficePermission('billing.payments.write')
  payment(@Body() input: RecordTicketPaymentDto) {
    return this.payments.recordPayment(input);
  }

  @Post(':paymentId/refunds')
  @RequireOfficePermission('billing.payments.write')
  refund(
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() input: RecordTicketRefundDto,
  ) {
    return this.payments.recordRefund(paymentId, input);
  }
}
