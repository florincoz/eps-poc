import type { MerchantEventInterface } from '../api/interfaces/merchant-event.interface';

export function merchantEvent(overrides: Partial<MerchantEventInterface> = {}): MerchantEventInterface {
  return {
    id: 'event-1',
    name: 'Jazz in the Attic',
    description: 'A candlelit late-night set.',
    startsAt: '2026-12-05T19:00:00.000Z',
    endsAt: '2026-12-05T21:30:00.000Z',
    timeZone: 'Europe/Bucharest',
    venueName: 'Mansarda Club',
    address: 'Strada Covaci 14',
    city: 'Bucharest',
    category: 'music',
    postalCode: null,
    countryCode: 'RO',
    onlineUrl: null,
    render3dUrl: null,
    render3dQuoteRequested: false,
    render3dQuoteBrief: null,
    capacity: 40,
    status: 'published',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    coverImage: null,
    ...overrides,
  };
}
