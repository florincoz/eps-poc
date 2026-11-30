import { Module } from '@nestjs/common';
import { OfficeSessionModule } from '../../../common/authentication/office-session/office-session.module';
import { OfficeRepositoriesModule } from '../../../common/office-repositories.module';
import { OfficeLoginService } from './office-login.service';

@Module({
  imports: [OfficeRepositoriesModule, OfficeSessionModule],
  providers: [OfficeLoginService],
  exports: [OfficeLoginService],
})
export class OfficeLoginModule {}
