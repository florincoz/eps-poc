import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthenticationModule } from '../../common/authentication/authentication.module';
import { AuthController } from './auth.controller';
import { CustomerAccountsModule } from './customer-accounts/customer-accounts.module';

@Module({
  imports: [
    AuthenticationModule,
    CustomerAccountsModule,
    ThrottlerModule.forRoot([{ limit: 10, ttl: 60_000 }]),
  ],
  controllers: [AuthController],
})
export class AuthModule {}
