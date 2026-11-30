import {
  EventAttendanceRepository,
  EventAttendanceStatusEnum,
  EventCapacityError,
  EventLikeRepository,
  EventRepository,
} from '@eps-nibiru/eps-db';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

@Injectable()
export class EventParticipationService {
  constructor(
    private readonly events: EventRepository,
    private readonly attendance: EventAttendanceRepository,
    private readonly likes: EventLikeRepository,
  ) {}

  async findAttendance(eventId: string, customerId: string) {
    await this.requirePublishedEvent(eventId);
    const response = await this.attendance.findResponse(eventId, customerId);
    return { status: response?.status ?? null };
  }

  async updateAttendance(eventId: string, customerId: string, status: EventAttendanceStatusEnum) {
    try {
      if (!(await this.attendance.respondToPublishedEvent(eventId, customerId, status))) {
        throw new NotFoundException('Event not found');
      }
      return { status };
    } catch (error) {
      if (error instanceof EventCapacityError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  async like(eventId: string, customerId: string): Promise<void> {
    await this.requirePublishedEvent(eventId);
    if (!(await this.likes.like(eventId, customerId))) {
      throw new ForbiddenException('You must be assigned to the event to like it');
    }
  }

  async unlike(eventId: string, customerId: string): Promise<void> {
    await this.requirePublishedEvent(eventId);
    await this.likes.unlike(eventId, customerId);
  }

  private async requirePublishedEvent(eventId: string): Promise<void> {
    if (!(await this.events.findPublishedById(eventId))) {
      throw new NotFoundException('Event not found');
    }
  }
}
