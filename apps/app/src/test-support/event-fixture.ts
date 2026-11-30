import type { EventDetailsInterface } from '../api/interfaces/event-details.interface';
import type { EventSummaryInterface } from '../api/interfaces/event-summary.interface';

export function eventSummary(overrides: Partial<EventSummaryInterface> = {}): EventSummaryInterface {
  return {
    id: 'event-1',
    name: 'Jazz in the Attic',
    description: 'A candlelit late-night set from a jazz trio.',
    startsAt: '2026-12-05T19:00:00.000Z',
    endsAt: '2026-12-05T21:30:00.000Z',
    timeZone: 'Europe/Bucharest',
    venueName: 'Mansarda Club',
    address: 'Strada Covaci 14',
    city: 'Bucharest',
    postalCode: null,
    countryCode: 'RO',
    onlineUrl: null,
    capacity: 40,
    status: 'published',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    coverImage: null,
    ...overrides,
  };
}

export function eventDetails(overrides: Partial<EventDetailsInterface> = {}): EventDetailsInterface {
  return {
    ...eventSummary(),
    render3dUrl: null,
    images: [],
    attendeeCount: 10,
    likeCount: 3,
    ...overrides,
  };
}

export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

/** Details for an event a week from now, so time-based states stay stable whenever the tests run. */
export function upcomingEventDetails(overrides: Partial<EventDetailsInterface> = {}): EventDetailsInterface {
  return eventDetails({ startsAt: daysFromNow(7), endsAt: daysFromNow(7.1), ...overrides });
}
