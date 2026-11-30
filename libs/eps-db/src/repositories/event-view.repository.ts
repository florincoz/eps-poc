import { Injectable } from '@nestjs/common';
import type { EventEntity } from '../entities/event.entity';
import { EventAttendanceRepository } from './event-attendance.repository';
import { EventImageRepository } from './event-image.repository';
import { EventLikeRepository } from './event-like.repository';

@Injectable()
export class EventViewRepository {
  constructor(
    private readonly images: EventImageRepository,
    private readonly attendance: EventAttendanceRepository,
    private readonly likes: EventLikeRepository,
  ) {}

  async withCovers(events: EventEntity[]) {
    const images = await this.images.findCovers(events.map((event) => event.id));
    const covers = new Map(images.map((image) => [image.eventId, image]));
    return events.map((event) => ({ ...event, coverImage: covers.get(event.id) ?? null }));
  }

  async withDetails(event: EventEntity) {
    const [images, attendeeCount, likeCount] = await Promise.all([
      this.images.listForEvent(event.id),
      this.attendance.countAttendees(event.id),
      this.likes.countForEvent(event.id),
    ]);
    return { ...event, images, coverImage: images[0] ?? null, attendeeCount, likeCount };
  }

  async listAttendees(eventId: string, limit: number, offset: number) {
    const attendees = await this.attendance.listAttendees(eventId, limit, offset);
    return attendees.map(({ customerId, assignment, createdAt }) => ({
      customerId,
      displayName: assignment.customer.displayName,
      email: assignment.customer.email,
      createdAt,
    }));
  }
}
