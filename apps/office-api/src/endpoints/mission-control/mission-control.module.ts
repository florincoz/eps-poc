import { Module } from '@nestjs/common';
import { OfficeAuthenticationModule } from '../../common/authentication/office-authentication.module';
import { MissionControlController } from './mission-control.controller';
import { MissionControlServiceModule } from './mission-control/mission-control.module';

@Module({
  imports: [OfficeAuthenticationModule, MissionControlServiceModule],
  controllers: [MissionControlController],
})
export class MissionControlModule {}
