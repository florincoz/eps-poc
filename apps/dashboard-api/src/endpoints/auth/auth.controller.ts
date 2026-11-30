import { accountProfile, LoginDto, type SessionAccountInterface } from '@eps-nibiru/common';
import { Body, Controller, Get, Header, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentMerchant } from '../../common/authentication/current-merchant.decorator';
import { MerchantAuthGuard } from '../../common/authentication/merchant-auth.guard';
import { RegisterMerchantDto } from './dtos/register-merchant.dto';
import { UpdateProfileDto } from './dtos/update-profile.dto';
import { MerchantAccountsService } from './merchant-accounts/merchant-accounts.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly merchants: MerchantAccountsService) {}

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  register(@Body() input: RegisterMerchantDto) {
    return this.merchants.register(input);
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(ThrottlerGuard)
  login(@Body() input: LoginDto) {
    return this.merchants.login(input);
  }

  @Get('profile')
  @Header('Cache-Control', 'no-store')
  @UseGuards(MerchantAuthGuard)
  profile(@CurrentMerchant() merchant: SessionAccountInterface) {
    return accountProfile(merchant);
  }

  @Patch('profile')
  @UseGuards(MerchantAuthGuard)
  updateProfile(
    @CurrentMerchant() merchant: SessionAccountInterface,
    @Body() input: UpdateProfileDto,
  ) {
    return this.merchants.updateProfile(merchant, input.displayName);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(MerchantAuthGuard)
  logout(@CurrentMerchant() merchant: SessionAccountInterface) {
    return this.merchants.logout(merchant);
  }
}
