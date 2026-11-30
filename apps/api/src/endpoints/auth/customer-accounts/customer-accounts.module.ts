import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../../common/api-repositories.module';
import { AuthSessionModule } from '../../../common/authentication/auth-session/auth-session.module';
import { CustomerAccountsService } from './customer-accounts.service';

@Module({
  imports: [ApiRepositoriesModule, AuthSessionModule],
  providers: [CustomerAccountsService],
  exports: [CustomerAccountsService],
})
export class CustomerAccountsModule {}
