import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ApiError } from '../../api/api-client';
import type { TicketHoldInterface } from '../../api/interfaces/ticket-hold.interface';
import type { TicketPaymentInterface } from '../../api/interfaces/ticket-payment.interface';
import {
  cancelTicketHold, getTicketHold, getTicketHoldWindow, getTicketPayment, getTicketTiers, reserveTickets, startTicketPayment,
} from '../../api/ticket-checkout-api';
import { useSession } from '../../session/SessionProvider';
import { daysFromNow, upcomingEventDetails } from '../../test-support/event-fixture';
import { sessionStub, signedInSession } from '../../test-support/session-stub';
import { TicketCheckoutPanel } from './TicketCheckoutPanel';

vi.mock('../../api/ticket-checkout-api', () => ({
  cancelTicketHold: vi.fn(), getTicketHold: vi.fn(), getTicketHoldWindow: vi.fn(), getTicketPayment: vi.fn(),
  getTicketTiers: vi.fn(), reserveTickets: vi.fn(), startTicketPayment: vi.fn(),
}));
vi.mock('../../session/SessionProvider', () => ({ useSession: vi.fn() }));

it('retries with the same hold ID, restores the countdown, and releases only after confirmation', async () => {
  sessionStorage.clear();
  vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
  const now = Date.now();
  const hold: TicketHoldInterface = {
    id: '32de7320-c52d-4432-85de-7482d7a7243e', status: 'active', currency: 'RON', totalMinor: 10_000,
    items: [{ tierId: 'early', quantity: 2, name: 'Early Bird', priceMinor: 5_000 }],
    expiresAt: now + 600_000, serverTime: now,
  };
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(hold.id as ReturnType<Crypto['randomUUID']>);
  vi.mocked(getTicketTiers).mockResolvedValue({ accountLimit: 4, tiers: [{
    id: 'early', name: 'Early Bird', priceMinor: 5_000, currency: 'RON', available: 500,
    saleStartsAt: daysFromNow(-1), saleEndsAt: daysFromNow(1),
  }] });
  vi.mocked(reserveTickets).mockRejectedValueOnce(new ApiError(0, 'Connection lost')).mockResolvedValueOnce(hold);
  vi.mocked(getTicketHold).mockResolvedValue({ ...hold, serverTime: now + 90_000 });
  vi.mocked(getTicketPayment).mockResolvedValue(null);
  vi.mocked(getTicketHoldWindow).mockResolvedValue({ holdUntil: null, retryAt: null, serverTime: now });
  vi.mocked(cancelTicketHold).mockResolvedValue({ ...hold, status: 'canceled' });

  const panel = <TicketCheckoutPanel event={upcomingEventDetails()} onLikeChanged={vi.fn()} />;
  const firstRender = render(panel);
  fireEvent.change(await screen.findByRole('spinbutton', { name: 'Early Bird quantity' }), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Hold tickets' }));
  await screen.findByText('Connection lost');
  fireEvent.click(screen.getByRole('button', { name: 'Hold tickets' }));
  const timer = await screen.findByRole('timer');
  expect(timer.textContent).toBe('10:00');
  expect(timer.parentElement?.textContent).toBe('You have 10:00 to make the payment.');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Pay' }).disabled).toBe(false);
  expect(reserveTickets).toHaveBeenCalledTimes(2);
  expect(vi.mocked(reserveTickets).mock.calls[0]).toEqual(vi.mocked(reserveTickets).mock.calls[1]);

  firstRender.unmount();
  render(panel);
  expect((await screen.findByRole('timer')).textContent).toBe('8:30');
  fireEvent.click(screen.getByRole('button', { name: 'Release tickets' }));
  const dialog = screen.getByRole('dialog', { name: 'Release these tickets?' });
  expect(cancelTicketHold).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Keep tickets' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('timer')).toBeTruthy();
  expect(cancelTicketHold).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Release tickets' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm release' }));
  await screen.findByText('Your ticket hold was released.');
  expect(cancelTicketHold).toHaveBeenCalledTimes(1);
  expect(cancelTicketHold).toHaveBeenCalledWith('event-1', hold.id, 'test-token');
  expect(sessionStorage.getItem('eps:ticket-hold:event-1:customer-1')).toBeNull();
});

it('starts one payment and shows its confirmation without naming the processor', async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    const now = Date.now();
    const holdId = 'cbee8142-9d0c-4c72-ab5e-ed7a986a9961';
    sessionStorage.setItem('eps:ticket-hold:event-1:customer-1', JSON.stringify({ id: holdId, selection: '' }));
    vi.mocked(getTicketHold).mockResolvedValue({
      id: holdId, status: 'active', currency: 'RON', totalMinor: 5_000,
      items: [{ tierId: 'early', quantity: 1, name: 'Early Bird', priceMinor: 5_000 }],
      expiresAt: now + 600_000, serverTime: now,
    });
    vi.mocked(getTicketHoldWindow).mockResolvedValue({ holdUntil: now + 600_000, retryAt: now + 720_000, serverTime: now });
    vi.mocked(getTicketTiers).mockResolvedValue({ accountLimit: 4, tiers: [] });
    const payment: TicketPaymentInterface = {
      id: 'bb2bb005-e228-4e8f-aad9-2bf8147f81bd', status: 'processing', message: null,
      ticketIds: [],
    };
    vi.mocked(startTicketPayment).mockResolvedValue(payment);
    const legacyReceipt = { ...payment, status: 'paid' as const, provider: 'Processor B', ticketIds: ['ticket-1'] };
    vi.mocked(getTicketPayment).mockResolvedValueOnce(null)
      .mockResolvedValueOnce(payment)
      .mockResolvedValueOnce(legacyReceipt);

    await act(async () => { render(<TicketCheckoutPanel event={upcomingEventDetails()} onLikeChanged={vi.fn()} />); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Pay' })); });
    expect(screen.getByRole('dialog', { name: 'Processing payment' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Release tickets' })).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(650));
    expect(screen.getByRole('dialog', { name: 'Processing payment' })).toBeTruthy();
    await act(async () => vi.advanceTimersByTimeAsync(650));
    const confirmation = screen.getByRole('dialog', { name: 'Payment completed' });
    expect(within(confirmation).getByRole('link', { name: 'Open My tickets' })).toBeTruthy();
    expect(screen.queryByText(/Processor [AB]/)).toBeNull();
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Done' }));
    expect(screen.getByText('1 ticket confirmed.')).toBeTruthy();
    expect(startTicketPayment).toHaveBeenCalledExactlyOnceWith('event-1', holdId, 'test-token', expect.any(String));
  } finally {
    sessionStorage.clear();
    vi.useRealTimers();
  }
});

it('restores a cooldown from the server and enables holding again when the countdown ends', async () => {
  vi.useFakeTimers();
  try {
    sessionStorage.clear();
    vi.mocked(useSession).mockReturnValue(sessionStub({ session: signedInSession }));
    const serverTime = Date.UTC(2026, 0, 1);
    vi.mocked(getTicketHoldWindow)
      .mockResolvedValueOnce({ holdUntil: serverTime - 30_000, retryAt: serverTime + 90_000, serverTime })
      .mockResolvedValue({ holdUntil: null, retryAt: null, serverTime: serverTime + 90_000 });
    vi.mocked(getTicketTiers).mockResolvedValue({ accountLimit: 4, tiers: [{
      id: 'early', name: 'Early Bird', priceMinor: 5_000, currency: 'RON', available: 500,
      saleStartsAt: daysFromNow(-1), saleEndsAt: daysFromNow(1),
    }] });

    await act(async () => {
      render(<TicketCheckoutPanel event={upcomingEventDetails()} onLikeChanged={vi.fn()} />);
    });
    const timerName = 'Time until you can hold tickets again';
    const holdButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Hold tickets' });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Early Bird quantity' }), { target: { value: '1' } });
    expect(screen.getByRole('timer', { name: timerName }).textContent).toBe('1:30');
    expect(holdButton.disabled).toBe(true);

    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('timer', { name: timerName }).textContent).toBe('1:29');
    await act(async () => vi.advanceTimersByTimeAsync(89_000));
    expect(screen.queryByRole('timer', { name: timerName })).toBeNull();
    expect(holdButton.disabled).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});
