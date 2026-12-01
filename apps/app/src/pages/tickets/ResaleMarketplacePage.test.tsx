import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResaleListingInterface } from '../../api/interfaces/resale-listing.interface';
import { listResale, startResalePayment } from '../../api/ticket-wallet-api';
import { useSession } from '../../session/SessionProvider';
import { sessionStub, signedInSession } from '../../test-support/session-stub';
import { ResaleMarketplacePage } from './ResaleMarketplacePage';

vi.mock('../../api/ticket-wallet-api', () => ({ listResale: vi.fn(), resalePayment: vi.fn(), startResalePayment: vi.fn() }));
vi.mock('../../session/SessionProvider', () => ({ useSession: vi.fn() }));

const listing: ResaleListingInterface = {
  id: 'listing-1', eventId: 'event-1', eventName: 'Demo festival', tierName: 'Early Bird', startsAt: '2027-01-01T10:00:00.000Z',
  currency: 'RON', priceMinor: 5_500, faceValueMinor: 5_000, isOwnListing: false,
};

describe('ResaleMarketplacePage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('lets the seller manage their listing and the buyer open checkout', async () => {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    vi.mocked(listResale).mockResolvedValue([{ ...listing, id: 'my-listing', isOwnListing: true }, listing]);
    render(<ResaleMarketplacePage />);

    const manage = await screen.findByRole('link', { name: 'Manage listing' });
    const ownListing = manage.closest('article')!;
    expect(manage.getAttribute('href')).toBe('/tickets');
    expect(within(ownListing).getByText(/your listing/i)).toBeTruthy();
    expect(within(ownListing).queryByRole('button', { name: /buy for/i })).toBeNull();
    expect(listResale).toHaveBeenCalledWith(expect.objectContaining({ accessToken: signedInSession.accessToken }));

    fireEvent.click(screen.getByRole('button', { name: /buy for/i }));
    expect(screen.getByRole('dialog', { name: 'Buy resale ticket?' })).toBeTruthy();
  });

  it('checks ownership again when a guest signs in from a public listing', async () => {
    const requestSignIn = vi.fn<ReturnType<typeof useSession>['requestSignIn']>();
    vi.mocked(useSession).mockReturnValue(sessionStub({ requestSignIn }));
    vi.mocked(listResale).mockImplementation(async ({ accessToken }) => [{ ...listing, isOwnListing: Boolean(accessToken) }]);
    const { rerender } = render(<ResaleMarketplacePage />);
    fireEvent.click(await screen.findByRole('button', { name: /buy for/i }));

    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    act(() => {
      rerender(<ResaleMarketplacePage />);
      requestSignIn.mock.calls[0][0]?.onSignedIn?.();
    });

    await screen.findByText('This is your listing. You can manage it in My tickets.');
    expect(screen.queryByRole('dialog', { name: 'Buy resale ticket?' })).toBeNull();
    expect(startResalePayment).not.toHaveBeenCalled();
    expect(listResale).toHaveBeenCalledWith(expect.objectContaining({ listingId: listing.id, accessToken: signedInSession.accessToken }));
  });
});
