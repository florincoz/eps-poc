import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModerateEventsService } from '../../../../apps/office-api/src/endpoints/events/moderate-events/moderate-events.service';

function createService() {
  const events = { approveMerchantEvent: vi.fn(), findForModeration: vi.fn(), remove: vi.fn() };
  const views = { withDetails: vi.fn(async (event: object) => ({ ...event, images: [] })) };
  const service = new ModerateEventsService(events as never, views as never);
  return { service, events, views };
}

let setup: ReturnType<typeof createService>;

beforeEach(() => {
  setup = createService();
});

describe('ModerateEventsService', () => {
  it('approves a pending event', async () => {
    setup.events.approveMerchantEvent.mockResolvedValue(true);
    await expect(setup.service.approve('event-1')).resolves.toBeUndefined();
  });

  it('tells a missing event apart from one that is not pending', async () => {
    setup.events.approveMerchantEvent.mockResolvedValue(false);
    setup.events.findForModeration.mockResolvedValueOnce(null);
    await expect(setup.service.approve('missing')).rejects.toThrow(NotFoundException);
    setup.events.findForModeration.mockResolvedValueOnce({ id: 'event-1', status: 'published' });
    await expect(setup.service.approve('event-1')).rejects.toThrow(ConflictException);
  });

  it('shows the organizer email without leaking the merchant record', async () => {
    const gatesFrozenAt = new Date();
    setup.events.findForModeration.mockResolvedValue({
      id: 'event-1', merchant: { email: 'organizer@example.test', passwordHash: 'x' }, ticketInventoryId: 'private-inventory', gatesFrozenAt,
    });
    const details = await setup.service.find('event-1');
    expect(details).toEqual({ id: 'event-1', images: [], organizerEmail: 'organizer@example.test', hasPaidTicketing: true, gatesFrozenAt });
  });

  it('reports removing a missing event', async () => {
    setup.events.remove.mockResolvedValue(false);
    await expect(setup.service.remove('missing')).rejects.toThrow(NotFoundException);
  });
});
