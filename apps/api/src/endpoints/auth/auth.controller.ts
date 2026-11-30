import { LoginDto, PageQueryDto, type SessionAccountInterface } from '@eps-nibiru/common';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { CurrentCustomer } from '../../common/authentication/current-account.decorators';
import { CustomerAuthGuard } from '../../common/authentication/customer-auth.guard';
import { CustomerAccountsService } from './customer-accounts/customer-accounts.service';
import { ChangePasswordDto } from './dtos/change-password.dto';
import { RegisterDto } from './dtos/register.dto';
import { UpdateProfileDto } from './dtos/update-profile.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly customers: CustomerAccountsService) {}

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  register(@Body() input: RegisterDto) {
    return this.customers.register(input);
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  login(@Body() input: LoginDto, @Req() request: Request) {
    return this.customers.login(input, request.ip);
  }

  @Get('profile')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  profile(@CurrentCustomer() customer: SessionAccountInterface) {
    return this.customers.profile(customer);
  }

  @Patch('profile')
  @UseGuards(CustomerAuthGuard)
  updateProfile(
    @CurrentCustomer() customer: SessionAccountInterface,
    @Body() input: UpdateProfileDto,
  ) {
    return this.customers.updateProfile(customer, input.displayName);
  }

  @Get('profile/events')
  @Header('Cache-Control', 'no-store')
  @UseGuards(CustomerAuthGuard)
  listEvents(@CurrentCustomer() customer: SessionAccountInterface, @Query() page: PageQueryDto) {
    return this.customers.listEvents(customer.id, page.limit, page.offset);
  }

  @Patch('password')
  @HttpCode(204)
  @UseGuards(CustomerAuthGuard, ThrottlerGuard)
  changePassword(
    @CurrentCustomer() customer: SessionAccountInterface,
    @Body() input: ChangePasswordDto,
  ) {
    return this.customers.changePassword(customer, input);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(CustomerAuthGuard)
  logout(@CurrentCustomer() customer: SessionAccountInterface) {
    return this.customers.logout(customer);
  }
}
