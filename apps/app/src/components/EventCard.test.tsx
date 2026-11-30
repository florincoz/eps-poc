import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { eventSummary } from '../test-support/event-fixture';
import { EventCard, MatchReason } from './EventCard';

describe('EventCard', () => {
  it('links to the event and shows its name and place', () => {
    render(<EventCard event={eventSummary()} />);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/events/event-1');
    expect(screen.getByText('Jazz in the Attic')).toBeTruthy();
    expect(screen.getByText(/Mansarda Club · Bucharest/)).toBeTruthy();
  });

  it('labels ranked search results', () => {
    const { rerender } = render(<EventCard event={eventSummary()} rank={1} variant="featured" />);
    expect(screen.getByText('Top match')).toBeTruthy();
    rerender(<EventCard event={eventSummary()} rank={3} />);
    expect(screen.getByText('#03')).toBeTruthy();
  });

  it('falls back to generated cover art without an image', () => {
    render(<EventCard event={eventSummary({ coverImage: null })} />);
    expect(screen.getByRole('img', { name: 'Jazz in the Attic' })).toBeTruthy();
  });
});

describe('MatchReason', () => {
  it('explains a match by meaning when no words overlap', () => {
    render(<MatchReason matchedTerms={[]} />);
    expect(screen.getByText(/Matched by meaning/)).toBeTruthy();
  });

  it('lists up to three matched words and counts the rest', () => {
    render(<MatchReason matchedTerms={['jazz', 'bucharest', 'evening', 'cozy']} />);
    expect(screen.getByText('jazz')).toBeTruthy();
    expect(screen.queryByText('cozy')).toBeNull();
    expect(screen.getByText('+1')).toBeTruthy();
  });
});
