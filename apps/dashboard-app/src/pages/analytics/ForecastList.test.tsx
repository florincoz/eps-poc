import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ReservationForecastInterface } from '../../api/interfaces/reservation-forecast.interface';
import { ForecastBullet, ForecastMethod } from './ForecastList';

function forecast(overrides: Partial<ReservationForecastInterface> = {}): ReservationForecastInterface {
  return {
    eventId: 'event-1',
    name: 'Jazz in the Attic',
    startsAt: '2026-12-05T19:00:00.000Z',
    capacity: 40,
    city: 'bucharest',
    category: 'music',
    confirmedRsvps: 18,
    status: 'estimated',
    estimatedRsvps: { lower: 30, estimated: 36, upper: 41 },
    capacitySignal: 'likely_to_fill',
    method: 'blended',
    comparableEvents: 8,
    daysOfPace: 6,
    validation: { cutoffs: 24, baselineMeanAbsoluteError: 4.2, blendedMeanAbsoluteError: 2.75 },
    ...overrides,
  };
}

describe('reservation forecasts', () => {
  it('captions an estimate with its likely range', () => {
    render(<ForecastBullet forecast={forecast()} />);
    expect(screen.getByText('18 reserved now · expected 36 (30–41) of 40')).toBeTruthy();
  });

  it('says how much history is missing before it can estimate', () => {
    render(
      <ForecastBullet
        forecast={forecast({ status: 'insufficient_history', estimatedRsvps: undefined, comparableEvents: 2, daysOfPace: 1 })}
      />,
    );
    expect(screen.getByText('18 reserved of 40 · needs more history (2 comparable events, 1 days observed)')).toBeTruthy();
  });

  it('explains the method and its back-tested error', () => {
    render(<ForecastMethod forecast={forecast()} />);
    expect(screen.getByText('Pace blended with comparable events')).toBeTruthy();
    expect(screen.getByText('±2.8 reservations')).toBeTruthy();
  });
});
