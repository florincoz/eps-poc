import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/api-client';
import type { TicketFeeSettingsInterface } from '../../api/interfaces/ticket-fee-settings.interface';
import { getTicketFee, updateTicketFee } from '../../api/ticket-fees-api';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { TicketFeesPanel } from './TicketFeesPanel';

vi.mock('../../api/ticket-fees-api', () => ({ getTicketFee: vi.fn(), updateTicketFee: vi.fn() }));
vi.mock('../../session/OfficeSessionProvider', () => ({ useOfficeSession: vi.fn() }));

const organizerDefault = { currency: 'RON', perTicketMinor: '350', effectiveAt: '2026-11-01T10:00:00.000Z' };

const eventSettings: TicketFeeSettingsInterface = {
  merchantId: 'merchant-1',
  eventId: 'event-1',
  configuredFee: null,
  effectiveFee: { ...organizerDefault, source: 'organizer' },
};

const organizerSettings: TicketFeeSettingsInterface = {
  merchantId: 'merchant-1',
  eventId: null,
  configuredFee: organizerDefault,
  effectiveFee: { ...organizerDefault, source: 'organizer' },
};

function stubFees(event = eventSettings, organizer = organizerSettings) {
  vi.mocked(getTicketFee).mockImplementation(async (scope) => (scope === 'events' ? event : organizer));
}

function eventOverrideForm() {
  return screen.getByRole('heading', { name: 'Event override' }).closest('form') as HTMLFormElement;
}

beforeEach(() => {
  vi.mocked(useOfficeSession).mockReturnValue({
    session: { accessToken: 'office-token' },
    handleProtectedError: vi.fn().mockReturnValue(false),
  } as never);
});

describe('TicketFeesPanel', () => {
  it('shows the fee that applies and where it comes from', async () => {
    stubFees();
    render(<TicketFeesPanel eventId="event-1" merchantId="merchant-1" />);
    await screen.findByText('Fee on new paid tickets');
    expect(screen.getAllByText(/RON\s?3\.50/).length).toBeGreaterThan(0);
    expect(screen.getByText('Organizer default', { selector: '.fee-summary__source' })).toBeTruthy();
    expect(within(eventOverrideForm()).getByText('Not set')).toBeTruthy();
  });

  it('saves an event override in minor units', async () => {
    stubFees();
    const override = { currency: 'RON', perTicketMinor: '250', effectiveAt: '2026-11-30T10:00:00.000Z' };
    vi.mocked(updateTicketFee).mockResolvedValue({ ...eventSettings, configuredFee: override, effectiveFee: { ...override, source: 'event' } });
    render(<TicketFeesPanel eventId="event-1" merchantId="merchant-1" />);
    await screen.findByText('Fee on new paid tickets');
    const form = eventOverrideForm();
    fireEvent.change(within(form).getByLabelText('Fee per paid ticket'), { target: { value: '2,50' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save fee' }));
    await screen.findByText('Event override', { selector: '.fee-summary__source' });
    expect(updateTicketFee).toHaveBeenCalledWith('events', 'event-1', 'office-token', { currency: 'RON', perTicketMinor: 250 });
  });

  it('rejects amounts with too many decimals without calling the API', async () => {
    stubFees();
    render(<TicketFeesPanel eventId="event-1" merchantId="merchant-1" />);
    await screen.findByText('Fee on new paid tickets');
    const form = eventOverrideForm();
    fireEvent.change(within(form).getByLabelText('Fee per paid ticket'), { target: { value: '2.505' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save fee' }));
    expect(within(form).getByRole('alert').textContent).toContain('at most 2 decimal places');
    expect(updateTicketFee).not.toHaveBeenCalled();
  });

  it('exempts an event with a zero fee', async () => {
    stubFees();
    vi.mocked(updateTicketFee).mockResolvedValue(eventSettings);
    render(<TicketFeesPanel eventId="event-1" merchantId="merchant-1" />);
    await screen.findByText('Fee on new paid tickets');
    fireEvent.click(screen.getByRole('button', { name: 'Exempt this event' }));
    await waitFor(() =>
      expect(updateTicketFee).toHaveBeenCalledWith('events', 'event-1', 'office-token', { currency: 'RON', perTicketMinor: 0 }),
    );
  });

  it('hides itself from office roles without billing access', async () => {
    vi.mocked(getTicketFee).mockRejectedValue(new ApiError(403, 'Forbidden'));
    const { container } = render(<TicketFeesPanel eventId="event-1" merchantId="merchant-1" />);
    await waitFor(() => expect(container.innerHTML).toBe(''));
  });
});
