import { EventCapacityError } from '@eps-nibiru/eps-db';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ManageEventsService } from '../../../../apps/dashboard-api/src/endpoints/events/manage-events/manage-events.service';

function checkViolation(constraint: string) {
  return new QueryFailedError('UPDATE', [], Object.assign(new Error('check violation'), { code: '23514', constraint }));
}

function createService() {
  const events = { createForMerchant: vi.fn(), updateForMerchant: vi.fn().mockResolvedValue(true), removeForMerchant: vi.fn() };
  const images = { addForMerchant: vi.fn() };
  const service = new ManageEventsService(events as never, images as never, {} as never);
  return { service, events, images };
}

let setup: ReturnType<typeof createService>;

beforeEach(() => {
  setup = createService();
});

describe('ManageEventsService', () => {
  it('creates events with real dates', async () => {
    setup.events.createForMerchant.mockResolvedValue({ id: 'event-1' });
    await setup.service.create('merchant-1', { name: 'Jazz', startsAt: '2026-12-05T19:00:00.000Z', endsAt: null } as never);
    expect(setup.events.createForMerchant).toHaveBeenCalledWith('merchant-1', {
      name: 'Jazz',
      startsAt: new Date('2026-12-05T19:00:00.000Z'),
      endsAt: null,
    });
  });

  it('requires at least one change', async () => {
    await expect(setup.service.update('merchant-1', 'event-1', { name: undefined } as never)).rejects.toThrow(BadRequestException);
    expect(setup.events.updateForMerchant).not.toHaveBeenCalled();
  });

  it('does not touch events owned by other organizers', async () => {
    setup.events.updateForMerchant.mockResolvedValue(false);
    await expect(setup.service.update('merchant-1', 'event-1', { name: 'New name' } as never)).rejects.toThrow(NotFoundException);
  });

  it('explains database rule violations', async () => {
    setup.events.updateForMerchant.mockRejectedValueOnce(new EventCapacityError('Capacity is below current reservations'));
    await expect(setup.service.update('merchant-1', 'event-1', { capacity: 2 } as never)).rejects.toThrow(ConflictException);

    setup.events.updateForMerchant.mockRejectedValueOnce(checkViolation('ck_events_date_range'));
    await expect(setup.service.update('merchant-1', 'event-1', { endsAt: '2020-01-01T00:00:00Z' } as never)).rejects.toThrow(
      'endsAt must be later than startsAt',
    );
  });

  it('reports a missing event when adding an image', async () => {
    setup.images.addForMerchant.mockResolvedValue(null);
    await expect(setup.service.addImage('merchant-1', 'missing', { url: 'https://img.example.test/a.jpg' } as never)).rejects.toThrow(
      NotFoundException,
    );
  });
});
