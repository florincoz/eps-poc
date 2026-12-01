import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventSummary } from '../test-support/event-fixture';
import { EventCard } from './EventCard';

describe('EventCard', () => {
  it('links to the event and shows its name and place', () => {
    render(<EventCard event={eventSummary()} />);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/events/event-1');
    expect(screen.getByText('Jazz in the Attic')).toBeTruthy();
    expect(screen.getByText(/Mansarda Club · Bucharest/)).toBeTruthy();
  });

  it('labels the featured search result', () => {
    const { rerender } = render(<EventCard event={eventSummary()} variant="featured" />);
    expect(screen.getByText('Top match')).toBeTruthy();
    rerender(<EventCard event={eventSummary()} />);
    expect(screen.queryByText('Top match')).toBeNull();
  });

  it('falls back to generated cover art without an image', () => {
    render(<EventCard event={eventSummary({ coverImage: null })} />);
    expect(screen.getByRole('img', { name: 'Jazz in the Attic' })).toBeTruthy();
  });
});
