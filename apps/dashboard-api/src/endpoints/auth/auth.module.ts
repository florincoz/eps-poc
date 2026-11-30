import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { MerchantAuthenticationModule } from '../../common/authentication/merchant-authentication.module';
import { AuthController } from './auth.controller';
import { MerchantAccountsModule } from './merchant-accounts/merchant-accounts.module';

@Module({
  imports: [
    MerchantAuthenticationModule,
    MerchantAccountsModule,
    ThrottlerModule.forRoot([{ limit: 10, ttl: 60_000 }]),
  ],
  controllers: [AuthController],
})
export class AuthModule {}
