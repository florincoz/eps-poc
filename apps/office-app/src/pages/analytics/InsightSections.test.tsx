import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ActionCards } from './InsightSections';

describe('ActionCards', () => {
  it('explains when there is nothing to recommend', () => {
    render(<ActionCards cards={[]} source="rules" />);
    expect(screen.getByText(/No recommended actions right now/)).toBeTruthy();
  });

  it('shows recommendations in plain language with their figures', () => {
    render(
      <ActionCards
        source="ai"
        cards={[
          {
            id: 'conversion:event-1',
            recommendation: 'Detail views are not turning into RSVPs. Add photos to lift RSVP conversion.',
            figures: { detailViews: 320, rsvpsPerDetailView: 0.031 },
            range: { from: '2026-11-01', to: '2026-12-01' },
            target: { eventId: 'event-1', eventName: 'Jazz in the Attic' },
          },
        ]}
      />,
    );
    expect(screen.getByText('Conversion', { selector: '.action-card__kind' })).toBeTruthy();
    expect(
      screen.getByText('Detail views are not turning into reservations. Add photos to lift reservation conversion.'),
    ).toBeTruthy();
    expect(screen.getByText('3.1%')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open event analytics/ }).getAttribute('href')).toBe('/events/event-1/analytics');
  });
});
