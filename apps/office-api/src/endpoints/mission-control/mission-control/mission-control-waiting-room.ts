import { randomInt } from 'node:crypto';
import type { WaitingRoomVisitorInterface } from './interfaces/waiting-room-visitor.interface';

export class MissionControlWaitingRoom {
  private readonly visitors: WaitingRoomVisitorInterface[] = [];
  private nextInLine = 0;
  private visitorId = 0;
  private openingPositionsAssigned = false;

  constructor(private readonly drawIndex: (upperExclusive: number) => number = randomInt) {}

  get size(): number {
    return this.visitors.length - this.nextInLine;
  }

  join(guestCount: number, botCount: number): void {
    const batchStart = this.visitors.length;
    for (let index = 0; index < guestCount + botCount; index += 1) {
      // Surviving bots arrive first in each simulated batch.
      this.visitors.push({ id: ++this.visitorId, isBot: index < botCount });
    }
    if (this.openingPositionsAssigned) this.shuffleFrom(batchStart);
  }

  assignOpeningPositions(): void {
    if (this.openingPositionsAssigned) return;
    this.shuffleFrom(0);
    this.openingPositionsAssigned = true;
  }

  admit(limit: number): WaitingRoomVisitorInterface[] {
    if (!this.openingPositionsAssigned) return [];
    const end = Math.min(this.nextInLine + limit, this.visitors.length);
    const admitted = this.visitors.slice(this.nextInLine, end);
    this.nextInLine = end;
    if (end === this.visitors.length || (end >= 2_048 && end * 2 >= this.visitors.length)) {
      this.visitors.splice(0, end);
      this.nextInLine = 0;
    }
    return admitted;
  }

  private shuffleFrom(start: number): void {
    for (let index = this.visitors.length - 1; index > start; index -= 1) {
      const selected = start + this.drawIndex(index - start + 1);
      [this.visitors[index], this.visitors[selected]] = [this.visitors[selected], this.visitors[index]];
    }
  }
}
