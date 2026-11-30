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
import type { EntityManager } from 'typeorm';
import { AnalyticsCaptureService } from '../../analytics/analytics-capture/analytics-capture.service';
import type { AnalyticsRequestInterface } from '../../analytics/interfaces/analytics-request.interface';

@Injectable()
export class EventParticipationService {
  constructor(
    private readonly events: EventRepository,
    private readonly attendance: EventAttendanceRepository,
    private readonly likes: EventLikeRepository,
    private readonly capture: AnalyticsCaptureService,
  ) {}

  async findAttendance(eventId: string, customerId: string) {
    await this.requirePublishedEvent(eventId);
    const response = await this.attendance.findResponse(eventId, customerId);
    return { status: response?.status ?? null };
  }

  async updateAttendance(
    eventId: string, customerId: string, status: EventAttendanceStatusEnum,
    tracking: AnalyticsRequestInterface,
  ) {
    try {
      await this.capture.recordMutation(tracking, customerId, eventId, 'attendance', status, async (manager) => {
        if (!(await this.attendance.respondToPublishedEvent(eventId, customerId, status, manager))) {
          throw new NotFoundException('Event not found');
        }
      });
      return { status };
    } catch (error) {
      if (error instanceof EventCapacityError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }

  async like(eventId: string, customerId: string, tracking: AnalyticsRequestInterface): Promise<void> {
    await this.capture.recordMutation(tracking, customerId, eventId, 'like', 'like', async (manager) => {
      await this.requirePublishedEvent(eventId, manager);
      if (!(await this.likes.like(eventId, customerId, manager))) {
        throw new ForbiddenException('You must be assigned to the event to like it');
      }
    });
  }

  async unlike(eventId: string, customerId: string, tracking: AnalyticsRequestInterface): Promise<void> {
    await this.capture.recordMutation(tracking, customerId, eventId, 'like', 'unlike', async (manager) => {
      await this.requirePublishedEvent(eventId, manager);
      await this.likes.unlike(eventId, customerId, manager);
    });
  }

  private async requirePublishedEvent(eventId: string, manager?: EntityManager): Promise<void> {
    if (!(await this.events.findPublishedById(eventId, manager))) {
      throw new NotFoundException('Event not found');
    }
  }
}
