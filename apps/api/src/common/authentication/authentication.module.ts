import { Module } from '@nestjs/common';
import { AuthSessionModule } from './auth-session/auth-session.module';
import { CustomerAuthGuard } from './customer-auth.guard';

@Module({
  imports: [AuthSessionModule],
  providers: [CustomerAuthGuard],
  exports: [AuthSessionModule, CustomerAuthGuard],
})
export class AuthenticationModule {}
