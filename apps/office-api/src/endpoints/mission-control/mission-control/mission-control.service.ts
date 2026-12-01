import type { MissionControlCommand } from '@eps-nibiru/common';
import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { MissionControlEngine } from './mission-control.engine';

@Injectable()
export class MissionControlService implements OnModuleInit, OnModuleDestroy {
  private engine = new MissionControlEngine();
  private clock?: NodeJS.Timeout;

  onModuleInit(): void {
    this.clock = setInterval(() => this.engine.advance(), 1_000).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.clock);
  }

  snapshot() {
    return this.engine.snapshot();
  }

  command(command: MissionControlCommand) {
    if (command === 'reset') this.engine = new MissionControlEngine();
    else this.engine.command(command);
    return this.snapshot();
  }
}
