import { accountProfile, LoginDto, type SessionAccountInterface } from '@eps-nibiru/common';
import { Body, Controller, Get, Header, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { CurrentOfficeUser } from '../../common/authentication/current-office.decorator';
import { OfficeAuthGuard } from '../../common/authentication/office-auth.guard';
import { OfficeLoginService } from './office-login/office-login.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly officeLogin: OfficeLoginService) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  login(@Body() input: LoginDto, @Req() request: Request) {
    return this.officeLogin.login(input, request.ip);
  }

  @Get('profile')
  @Header('Cache-Control', 'no-store')
  @UseGuards(OfficeAuthGuard)
  profile(@CurrentOfficeUser() user: SessionAccountInterface) {
    return accountProfile(user);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(OfficeAuthGuard)
  logout(@CurrentOfficeUser() user: SessionAccountInterface) {
    return this.officeLogin.logout(user);
  }
}
