import { Link } from '../router/router';
import { Dialog } from './Dialog';
import './checkout-payment-dialog.css';

export function CheckoutPaymentDialog({ status, message, onClose }: {
  status: 'processing' | 'paid' | 'failed';
  message?: string | null;
  onClose: () => void;
}) {
  const title = status === 'paid' ? 'Payment completed' : status === 'failed' ? 'Payment could not be completed' : 'Processing payment';

  return (
    <Dialog label={title} className="checkout-payment-dialog" onClose={onClose}>
      <div role={status === 'failed' ? 'alert' : 'status'}>
        {status === 'processing' && <span className="spinner" aria-hidden="true" />}
        <h2 className="rsvp-card__title">{title}</h2>
        <p className="muted">{status === 'paid' ? 'Your tickets are ready in My tickets.'
          : status === 'failed' ? message ?? 'Please try again.'
          : 'Please wait while we confirm your payment.'}</p>
      </div>
      {status !== 'processing' && (
        <div className="checkout-payment-dialog__actions">
          <button type="button" className="button button--ghost" onClick={onClose}>{status === 'paid' ? 'Done' : 'Close payment'}</button>
          {status === 'paid' && <Link to="/tickets" className="button button--primary" onClick={onClose}>Open My tickets</Link>}
        </div>
      )}
    </Dialog>
  );
}
