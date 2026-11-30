import { Module } from '@nestjs/common';
import { OfficeRepositoriesModule } from '../../office-repositories.module';
import { OfficeSessionService } from './office-session.service';

@Module({
  imports: [OfficeRepositoriesModule],
  providers: [OfficeSessionService],
  exports: [OfficeSessionService],
})
export class OfficeSessionModule {}
