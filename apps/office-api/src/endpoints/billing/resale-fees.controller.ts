import { Body, Controller, Get, Header, Put } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { SetResaleFeeDto } from './dtos/set-resale-fee.dto';
import { ResaleFeesService } from './resale-fees/resale-fees.service';

@Controller('billing/resale-fee')
export class ResaleFeesController {
  constructor(private readonly fees: ResaleFeesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('billing.fees.manage')
  get() {
    return this.fees.get();
  }

  @Put()
  @RequireOfficePermission('billing.fees.manage')
  set(@Body() settings: SetResaleFeeDto) {
    return this.fees.set(settings.rateBasisPoints);
  }
}
