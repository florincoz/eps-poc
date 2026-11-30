import { Body, Controller, Get, Header, Param, Put } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { UpdatePaymentProviderDto } from './dtos/update-payment-provider.dto';
import { PaymentProvidersService } from './payment-providers/payment-providers.service';

@Controller('billing/payment-providers')
export class PaymentProvidersController {
  constructor(private readonly providers: PaymentProvidersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('billing.providers.manage')
  list() {
    return this.providers.list();
  }

  @Put(':code')
  @RequireOfficePermission('billing.providers.manage')
  update(@Param('code') code: string, @Body() input: UpdatePaymentProviderDto) {
    return this.providers.update(code, input);
  }
}

@Controller('analytics/payment-providers')
export class PaymentProviderAnalyticsController {
  constructor(private readonly providers: PaymentProvidersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('analytics.read')
  report() {
    return this.providers.analytics();
  }
}
