import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { RequireOfficePermission } from '../../common/authentication/office-auth.guard';
import { MissionControlCommandDto } from './dtos/mission-control-command.dto';
import { MissionControlService } from './mission-control/mission-control.service';

@Controller('mission-control')
export class MissionControlController {
  constructor(private readonly missionControl: MissionControlService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @RequireOfficePermission('mission-control.manage')
  snapshot() {
    return this.missionControl.snapshot();
  }

  @Post('commands')
  @HttpCode(200)
  @RequireOfficePermission('mission-control.manage')
  command(@Body() input: MissionControlCommandDto) {
    return this.missionControl.command(input.command);
  }
}
