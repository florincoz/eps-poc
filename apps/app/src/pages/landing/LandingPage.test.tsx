import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { listPublishedEvents } from '../../api/events-api';
import { eventSummary } from '../../test-support/event-fixture';
import { LandingPage } from './LandingPage';

vi.mock('../../api/events-api', () => ({ listPublishedEvents: vi.fn() }));
vi.mock('./Starfield', () => ({ Starfield: () => null }));

describe('LandingPage search results', () => {
  it('displays the API order without inferring how individual events matched', async () => {
    window.history.replaceState(null, '', '/?q=quiet%20jazz');
    vi.mocked(listPublishedEvents).mockResolvedValueOnce([
      eventSummary({ id: 'mellow', name: 'Candlelit Strings', description: 'A mellow acoustic trio.' }),
      eventSummary({ id: 'jazz', name: 'Jazz in the Attic', description: 'A jazz concert.' }),
    ]);

    render(<LandingPage />);
    await screen.findByRole('heading', { name: 'Candlelit Strings' });
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Candlelit Strings',
      'Jazz in the Attic',
    ]);
    expect(screen.queryByText(/matched by meaning|understood by meaning|mentions|what we understood/i)).toBeNull();
  });
});
