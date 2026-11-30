import { EventAttendanceStatusEnum, EventCapacityError } from '@eps-nibiru/eps-db';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventParticipationService } from '../../../../apps/api/src/endpoints/events/event-participation/event-participation.service';

const tracking = { requestId: 'request-1' } as never;
const transaction = { name: 'transaction-manager' };

function createService() {
  const events = { findPublishedById: vi.fn().mockResolvedValue({ id: 'event-1' }) };
  const attendance = { findResponse: vi.fn(), respondToPublishedEvent: vi.fn().mockResolvedValue(true) };
  const likes = { like: vi.fn().mockResolvedValue(true), unlike: vi.fn() };
  // Runs the mutation inside a fake transaction, as the real capture service does.
  const capture = {
    recordMutation: vi.fn(async (_tracking, _customerId, _eventId, _operation, _action, mutate) => mutate(transaction)),
  };
  const service = new EventParticipationService(events as never, attendance as never, likes as never, capture as never);
  return { service, events, attendance, likes, capture };
}

let setup: ReturnType<typeof createService>;

beforeEach(() => {
  setup = createService();
});

describe('EventParticipationService', () => {
  it('returns no reply when the guest has not answered yet', async () => {
    setup.attendance.findResponse.mockResolvedValue(null);
    await expect(setup.service.findAttendance('event-1', 'customer-1')).resolves.toEqual({ status: null });
  });

  it('saves a reply inside the tracked transaction', async () => {
    await expect(
      setup.service.updateAttendance('event-1', 'customer-1', EventAttendanceStatusEnum.Attending, tracking),
    ).resolves.toEqual({ status: 'attending' });
    expect(setup.capture.recordMutation).toHaveBeenCalledWith(tracking, 'customer-1', 'event-1', 'attendance', 'attending', expect.any(Function));
    expect(setup.attendance.respondToPublishedEvent).toHaveBeenCalledWith('event-1', 'customer-1', 'attending', transaction);
  });

  it('turns a full event into a conflict', async () => {
    setup.attendance.respondToPublishedEvent.mockRejectedValue(new EventCapacityError('Event is full'));
    await expect(
      setup.service.updateAttendance('event-1', 'customer-1', EventAttendanceStatusEnum.Attending, tracking),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects replies to events that are not published', async () => {
    setup.attendance.respondToPublishedEvent.mockResolvedValue(false);
    await expect(
      setup.service.updateAttendance('event-1', 'customer-1', EventAttendanceStatusEnum.Declined, tracking),
    ).rejects.toThrow(NotFoundException);
  });

  it('only lets guests on the list like an event', async () => {
    await expect(setup.service.like('event-1', 'customer-1', tracking)).resolves.toBeUndefined();
    setup.likes.like.mockResolvedValue(false);
    await expect(setup.service.like('event-1', 'customer-1', tracking)).rejects.toThrow(ForbiddenException);
  });

  it('checks the event exists before unliking', async () => {
    setup.events.findPublishedById.mockResolvedValue(null);
    await expect(setup.service.unlike('missing', 'customer-1', tracking)).rejects.toThrow(NotFoundException);
    expect(setup.likes.unlike).not.toHaveBeenCalled();
  });
});
