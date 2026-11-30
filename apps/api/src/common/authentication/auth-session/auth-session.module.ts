import { Module } from '@nestjs/common';
import { ApiRepositoriesModule } from '../../api-repositories.module';
import { AuthSessionService } from './auth-session.service';

@Module({
  imports: [ApiRepositoriesModule],
  providers: [AuthSessionService],
  exports: [AuthSessionService],
})
export class AuthSessionModule {}
