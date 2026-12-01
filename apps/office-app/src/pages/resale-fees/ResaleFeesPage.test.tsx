import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getResaleFee, updateResaleFee } from '../../api/resale-fee-api';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { ResaleFeesPage } from './ResaleFeesPage';

vi.mock('../../api/resale-fee-api', () => ({ getResaleFee: vi.fn(), updateResaleFee: vi.fn() }));
vi.mock('../../session/OfficeSessionProvider', () => ({ useOfficeSession: vi.fn() }));
vi.mock('../../toasts/ToastProvider', () => ({ useToast: () => vi.fn() }));

describe('ResaleFeesPage', () => {
  it('loads the configured percentage and saves it in basis points', async () => {
    vi.mocked(useOfficeSession).mockReturnValue({
      session: { accessToken: 'office-token' }, handleProtectedError: vi.fn().mockReturnValue(false),
    } as never);
    const updatedAt = '2026-11-30T12:00:00.000Z';
    vi.mocked(getResaleFee).mockResolvedValue({ rateBasisPoints: 500, updatedAt });
    vi.mocked(updateResaleFee).mockResolvedValue({ rateBasisPoints: 725, updatedAt });
    render(<ResaleFeesPage />);

    const input = await screen.findByRole<HTMLInputElement>('spinbutton', { name: 'Seller fee (%)' });
    expect(input.value).toBe('5');
    fireEvent.change(input, { target: { value: '7.25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save fee' }));

    await waitFor(() => expect(updateResaleFee).toHaveBeenCalledWith('office-token', 725));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save fee' }).disabled).toBe(true));
  });
});
