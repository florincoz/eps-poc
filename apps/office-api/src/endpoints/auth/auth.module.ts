import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { AuthController } from './auth.controller';
import { OfficeLoginModule } from './office-login/office-login.module';

@Module({
  imports: [
    OfficeAuthenticationModule,
    OfficeLoginModule,
    ThrottlerModule.forRoot([{ limit: 10, ttl: 60_000 }]),
  ],
  controllers: [AuthController],
})
export class AuthModule {}
