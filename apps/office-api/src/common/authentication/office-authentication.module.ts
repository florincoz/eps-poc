import { Module } from '@nestjs/common';
import { OfficeRepositoriesModule } from '../office-repositories.module';
import { OfficeAuthGuard } from './office-auth.guard';
import { OfficeSessionModule } from './office-session/office-session.module';

@Module({
  imports: [OfficeRepositoriesModule, OfficeSessionModule],
  providers: [OfficeAuthGuard],
  exports: [OfficeRepositoriesModule, OfficeSessionModule, OfficeAuthGuard],
})
export class OfficeAuthenticationModule {}
