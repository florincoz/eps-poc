import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OwnedTicketInterface } from '../../api/interfaces/owned-ticket.interface';
import { cancelListing, getWallet, listTicket } from '../../api/ticket-wallet-api';
import { useSession } from '../../session/SessionProvider';
import { sessionStub, signedInSession } from '../../test-support/session-stub';
import { formatTicketPrice } from '../../utils/ticket-price';
import { prepareTicket, readOfflineWallet, saveOfflineWallet } from './ticket-wallet-storage';
import { TicketWalletPage } from './TicketWalletPage';

vi.mock('../../api/ticket-wallet-api', () => ({ cancelListing: vi.fn(), getWallet: vi.fn(), listTicket: vi.fn() }));
vi.mock('../../session/SessionProvider', () => ({ useSession: vi.fn() }));
vi.mock('./ticket-wallet-storage', () => ({ prepareTicket: vi.fn(), readOfflineWallet: vi.fn(), saveOfflineWallet: vi.fn() }));
vi.mock('./RotatingTicketCode', () => ({ RotatingTicketCode: () => <img alt="Rotating admission QR code" /> }));

const ticket: OwnedTicketInterface = {
  id: 'ticket-1', eventId: 'event-1', eventName: 'Demo festival', tierName: 'Early Bird', currency: 'RON',
  faceValueMinor: 9900, version: 1, expiresAt: '2099-01-01T10:00:00.000Z', canResell: true, redeemed: false,
  resaleFeeBasisPoints: 750,
  listingId: null, listingStatus: null, credential: { payload: 'payload', signature: 'signature' }, seed: 'seed',
};

describe('TicketWalletPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    vi.mocked(prepareTicket).mockImplementation(async (ownedTicket) => ({ ...ownedTicket, key: {} as CryptoKey }));
    vi.mocked(saveOfflineWallet).mockResolvedValue(true);
  });

  it('saves the signed-in guest’s tickets without an extra action', async () => {
    vi.mocked(getWallet).mockResolvedValue([ticket]);
    render(<TicketWalletPage />);

    await screen.findByText('Available offline');
    expect(saveOfflineWallet).toHaveBeenCalledWith(signedInSession.profile.id, [expect.objectContaining({ id: ticket.id })]);
    expect(screen.queryByRole('button', { name: /save tickets/i })).toBeNull();
  });

  it('opens a saved ticket when the API is unreachable', async () => {
    vi.mocked(getWallet).mockRejectedValue(new Error('Offline'));
    vi.mocked(readOfflineWallet).mockResolvedValue([{ ...ticket, key: {} as CryptoKey }]);
    render(<TicketWalletPage />);

    await screen.findByText('Showing saved tickets');
    fireEvent.click(screen.getByRole('button', { name: 'Show QR code' }));
    expect(screen.getByRole('img', { name: 'Rotating admission QR code' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'List for resale' })).toBeNull();
  });

  it('removes a listing and publishes a resale price in minor currency units', async () => {
    vi.mocked(getWallet).mockResolvedValueOnce([{ ...ticket, listingId: 'listing-1', listingStatus: 'available' }])
      .mockResolvedValue([ticket]);
    render(<TicketWalletPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Remove from resale list' }));
    await waitFor(() => expect(cancelListing).toHaveBeenCalledWith('listing-1', signedInSession.accessToken));

    fireEvent.click(await screen.findByRole('button', { name: 'List for resale' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: /resale price/i }), { target: { value: '102.50' } });
    expect(screen.getByText('Buyer pays').nextElementSibling?.textContent).toBe(formatTicketPrice(10250, 'RON'));
    expect(screen.getByText('Seller fee (7.5%)').nextElementSibling?.textContent).toBe(formatTicketPrice(768, 'RON'));
    expect(screen.getByText('You receive').nextElementSibling?.textContent).toBe(formatTicketPrice(9482, 'RON'));
    fireEvent.click(screen.getByRole('button', { name: 'Publish resale listing' }));
    await waitFor(() => expect(listTicket).toHaveBeenCalledWith(ticket.id, 10250, 750, signedInSession.accessToken));
  });
});
