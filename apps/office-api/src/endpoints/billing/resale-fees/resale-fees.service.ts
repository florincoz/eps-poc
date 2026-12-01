import { ResaleFeeSettingsRepository } from '@eps-nibiru/eps-db';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ResaleFeesService {
  constructor(private readonly settings: ResaleFeeSettingsRepository) {}

  get() {
    return this.settings.get();
  }

  set(rateBasisPoints: number) {
    return this.settings.set(rateBasisPoints);
  }
}
