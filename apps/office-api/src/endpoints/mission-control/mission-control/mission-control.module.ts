import { Module } from '@nestjs/common';
import { MissionControlService } from './mission-control.service';

@Module({ providers: [MissionControlService], exports: [MissionControlService] })
export class MissionControlServiceModule {}
