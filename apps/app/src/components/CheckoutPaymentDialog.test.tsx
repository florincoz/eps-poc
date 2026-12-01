import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CheckoutPaymentDialog } from './CheckoutPaymentDialog';

describe('CheckoutPaymentDialog', () => {
  it('changes from processing to a completed payment with a ticket link', () => {
    const onClose = vi.fn();
    const { rerender } = render(<CheckoutPaymentDialog status="processing" onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Processing payment' })).toBeTruthy();
    expect(screen.queryByText('Payment completed')).toBeNull();

    rerender(<CheckoutPaymentDialog status="paid" onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Payment completed' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open My tickets' }).getAttribute('href')).toBe('/tickets');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows the payment error in the dialog', () => {
    render(<CheckoutPaymentDialog status="failed" message="The payment was declined." onClose={() => undefined} />);
    expect(screen.getByRole('alert').textContent).toContain('The payment was declined.');
    expect(screen.queryByText('Payment completed')).toBeNull();
  });
});
