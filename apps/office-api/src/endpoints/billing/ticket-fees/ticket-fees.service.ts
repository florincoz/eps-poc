import { TicketFeeRepository, type TicketFeeTargetInterface } from '@eps-nibiru/eps-db';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { SetTicketFeeDto } from '../dtos/set-ticket-fee.dto';

@Injectable()
export class TicketFeesService {
  constructor(private readonly fees: TicketFeeRepository) {}

  async get(target: TicketFeeTargetInterface) {
    return this.requireTarget(await this.fees.get(target), target);
  }

  async set(target: TicketFeeTargetInterface, fee: SetTicketFeeDto | null) {
    return this.requireTarget(await this.fees.set(target, fee), target);
  }

  private requireTarget<T>(settings: T | null, target: TicketFeeTargetInterface): T {
    if (settings === null) {
      throw new NotFoundException(target.type === 'event' ? 'Event not found' : 'Organizer not found');
    }
    return settings;
  }
}
