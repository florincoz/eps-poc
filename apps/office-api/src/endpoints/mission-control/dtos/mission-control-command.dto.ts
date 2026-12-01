import { missionControlCommands, type MissionControlCommand } from '@eps-nibiru/common';
import { IsIn } from 'class-validator';

export class MissionControlCommandDto {
  @IsIn(missionControlCommands)
  command!: MissionControlCommand;
}
