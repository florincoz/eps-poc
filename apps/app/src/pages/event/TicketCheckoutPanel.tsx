import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import type { EventDetailsInterface } from '../../api/interfaces/event-details.interface';
import type { PublicTicketTiersInterface } from '../../api/interfaces/public-ticket-tiers.interface';
import type { TicketHoldInterface } from '../../api/interfaces/ticket-hold.interface';
import type { TicketPaymentInterface } from '../../api/interfaces/ticket-payment.interface';
import {
  cancelTicketHold, getTicketHold, getTicketHoldWindow, getTicketPayment, getTicketTiers, reserveTickets, startTicketPayment,
} from '../../api/ticket-checkout-api';
import { CheckoutPaymentDialog } from '../../components/CheckoutPaymentDialog';
import { Dialog } from '../../components/Dialog';
import { useSession } from '../../session/SessionProvider';
import { Link } from '../../router/router';
import { formatTicketPrice as formatPrice } from '../../utils/ticket-price';
import { saveLatestWallet } from '../tickets/ticket-wallet-storage';
import { LikeControl } from './LikeControl';

type SavedRequest = { id: string; selection: string };

function secondsRemaining(deadline: number): number {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1_000));
}

function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function readSavedRequest(key: string): SavedRequest | null {
  try {
    const request = JSON.parse(sessionStorage.getItem(key) ?? 'null') as SavedRequest | null;
    return typeof request?.id === 'string' && typeof request.selection === 'string' ? request : null;
  } catch {
    return null;
  }
}

function saveRequest(key: string, request: SavedRequest | null): void {
  try {
    if (request) sessionStorage.setItem(key, JSON.stringify(request));
    else sessionStorage.removeItem(key);
  } catch {
    // The cart remains usable in this tab when browser storage is disabled.
  }
}

export function TicketCheckoutPanel({ event, onLikeChanged }: {
  event: EventDetailsInterface;
  onLikeChanged: () => Promise<void>;
}) {
  const { session } = useSession();
  const storageKey = `eps:ticket-hold:${event.id}:${session?.profile.id ?? 'guest'}`;
  return (
    <div className="rsvp-card ticket-checkout">
      <TicketSelection key={storageKey} event={event} storageKey={storageKey} />
      <Link to={`/resale?eventId=${encodeURIComponent(event.id)}`} className="text-link">Official resale for this event</Link>
      <div className="rsvp-card__divider" />
      <LikeControl event={event} onLikeChanged={onLikeChanged} />
    </div>
  );
}

function TicketSelection({ event, storageKey }: { event: EventDetailsInterface; storageKey: string }) {
  const { session, requestSignIn, handleProtectedError } = useSession();
  const accessToken = session?.accessToken;
  const userId = session?.profile.id;
  const [catalog, setCatalog] = useState<PublicTicketTiersInterface | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<{ hold: TicketHoldInterface; deadline: number } | null>(null);
  const [payment, setPayment] = useState<TicketPaymentInterface | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [holdWindow, setHoldWindow] = useState<{ holdUntil: number; retryAt: number } | null>(null);
  const [retryRemaining, setRetryRemaining] = useState(0);
  const [working, setWorking] = useState(false);
  const [isConfirmingRelease, setIsConfirmingRelease] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [initialRequest] = useState(() => readSavedRequest(storageKey));
  const request = useRef(initialRequest);
  const paymentRequest = useRef<string | null>(null);
  const paymentStatus = payment?.status;
  const holdId = cart?.hold.id;

  useEffect(() => {
    if (paymentStatus === 'paid' && userId && accessToken) {
      void saveLatestWallet(userId, accessToken).catch(() => undefined);
    }
  }, [accessToken, paymentStatus, userId]);

  useEffect(() => {
    const controller = new AbortController();
    getTicketTiers(event.id, controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setCatalog(value);
      setLoadError(null);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setLoadError(describeError(failure));
    });
    return () => controller.abort();
  }, [event.id, refresh]);

  useEffect(() => {
    const saved = request.current;
    if (!accessToken || !saved) return;
    const controller = new AbortController();
    setWorking(true);
    Promise.all([
      getTicketHold(event.id, saved.id, accessToken, controller.signal).catch((failure: unknown) => {
        if (failure instanceof ApiError && failure.status === 404) return null;
        throw failure;
      }),
      getTicketPayment(event.id, saved.id, accessToken, controller.signal),
    ]).then(([hold, savedPayment]) => {
      if (controller.signal.aborted) return;
      setPayment(savedPayment);
      if (savedPayment?.status === 'processing') setIsPaymentOpen(true);
      if (hold && (hold.status === 'active' || hold.status === 'processing' || savedPayment?.status === 'processing')) {
        const deadline = Date.now() + hold.expiresAt - hold.serverTime;
        setCart({ hold, deadline });
        setRemaining(secondsRemaining(deadline));
      } else if (savedPayment?.status !== 'paid' && savedPayment?.status !== 'processing') {
        request.current = null;
        saveRequest(storageKey, null);
        if (hold?.status === 'expired') setNotice('Your previous ticket hold expired.');
      }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !(failure instanceof ApiError && failure.status === 404)
        && !handleProtectedError(failure)) setError(describeError(failure));
    }).finally(() => { if (!controller.signal.aborted) setWorking(false); });
    return () => controller.abort();
  }, [event.id, accessToken, storageKey, handleProtectedError]);

  useEffect(() => {
    const paidHoldId = holdId ?? request.current?.id;
    if (paymentStatus !== 'processing' || !paidHoldId || !accessToken) return;
    const controller = new AbortController();
    let timer: number;
    const schedule = () => { timer = window.setTimeout(() => void poll(), 650); };

    async function poll() {
      try {
        const result = await getTicketPayment(event.id, paidHoldId!, accessToken!, controller.signal);
        if (controller.signal.aborted) return;
        if (!result || result.status === 'processing') {
          if (result) setPayment(result);
          schedule();
          return;
        }
        if (result.status !== 'paid') {
          const current = await getTicketHold(event.id, paidHoldId!, accessToken!, controller.signal).catch((failure: unknown) => {
            if (failure instanceof ApiError && failure.status === 404) return null;
            throw failure;
          });
          if (controller.signal.aborted) return;
          if (current?.status === 'active') {
            const deadline = Date.now() + current.expiresAt - current.serverTime;
            setCart({ hold: current, deadline });
            setRemaining(secondsRemaining(deadline));
          } else {
            request.current = null;
            saveRequest(storageKey, null);
            setCart(null);
            setRefresh((value) => value + 1);
          }
        }
        paymentRequest.current = null;
        setPayment(result);
      } catch (failure) {
        if (!controller.signal.aborted && !handleProtectedError(failure)) schedule();
      }
    }

    schedule();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [event.id, holdId, accessToken, paymentStatus, handleProtectedError, storageKey]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    getTicketHoldWindow(event.id, accessToken, controller.signal).then(({ holdUntil, retryAt, serverTime }) => {
      if (controller.signal.aborted) return;
      if (holdUntil === null || retryAt === null) {
        setHoldWindow(null);
        setRetryRemaining(0);
        return;
      }
      const offset = Date.now() - serverTime;
      const localWindow = { holdUntil: holdUntil + offset, retryAt: retryAt + offset };
      const wait = localWindow.holdUntil <= Date.now() ? secondsRemaining(localWindow.retryAt) : 0;
      setHoldWindow(localWindow);
      setRetryRemaining(wait);
      if (wait > 0) setError(null);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) handleProtectedError(failure);
    });
    return () => controller.abort();
  }, [event.id, accessToken, refresh, handleProtectedError]);

  useEffect(() => {
    if (!cart && !holdWindow) return;
    const timer = window.setInterval(() => {
      if (holdWindow && holdWindow.holdUntil <= Date.now()) {
        const wait = secondsRemaining(holdWindow.retryAt);
        setRetryRemaining(wait);
        if (wait === 0) {
          setHoldWindow(null);
          setRefresh((current) => current + 1);
        }
      }
      if (!cart || paymentStatus === 'processing' || paymentStatus === 'paid') return;
      const seconds = secondsRemaining(cart.deadline);
      setRemaining(seconds);
      if (seconds === 0) {
        request.current = null;
        saveRequest(storageKey, null);
        setCart(null);
        setIsConfirmingRelease(false);
        setNotice('Your ticket hold expired.');
        setRefresh((current) => current + 1);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [cart, holdWindow, paymentStatus, storageKey]);

  async function reserve(event_: FormEvent<HTMLFormElement>) {
    event_.preventDefault();
    if (retryRemaining > 0) return;
    if (!accessToken) {
      requestSignIn({ reason: `Sign in to hold tickets for ${event.name}.`, eventId: event.id, eventName: event.name });
      return;
    }
    const items = Object.entries(quantities).filter(([, quantity]) => quantity > 0)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([tierId, quantity]) => ({ tierId, quantity }));
    if (!items.length) return;
    const selection = JSON.stringify(items);
    const pending = request.current?.selection === selection ? request.current : { id: crypto.randomUUID(), selection };
    request.current = pending;
    saveRequest(storageKey, pending);
    setWorking(true);
    setError(null);
    setNotice(null);
    setPayment(null);
    setPaymentError(null);
    paymentRequest.current = null;
    try {
      const hold = await reserveTickets(event.id, pending.id, accessToken, items);
      if (hold.status === 'active' || hold.status === 'processing') {
        const deadline = Date.now() + hold.expiresAt - hold.serverTime;
        setCart({ hold, deadline });
        setRemaining(secondsRemaining(deadline));
        setQuantities({});
        setRefresh((current) => current + 1);
      } else {
        request.current = null;
        saveRequest(storageKey, null);
        setNotice('That hold has ended. Select tickets for a new hold.');
        setRefresh((current) => current + 1);
      }
    } catch (failure) {
      if (!handleProtectedError(failure)) setError(describeError(failure));
      if (failure instanceof ApiError && failure.status === 409) {
        setQuantities({});
        setRefresh((current) => current + 1);
      }
    } finally {
      setWorking(false);
    }
  }

  async function pay() {
    if (!cart || !accessToken || working) return;
    const requestId = paymentRequest.current ?? crypto.randomUUID();
    paymentRequest.current = requestId;
    setWorking(true);
    setError(null);
    setPayment(null);
    setPaymentError(null);
    setIsPaymentOpen(true);
    try {
      const result = await startTicketPayment(event.id, cart.hold.id, accessToken, requestId);
      if (result.status !== 'processing') paymentRequest.current = null;
      setPayment(result);
    } catch (failure) {
      if (!handleProtectedError(failure)) setPaymentError(describeError(failure));
    } finally {
      setWorking(false);
    }
  }

  async function release() {
    if (!cart || !accessToken) return;
    setIsConfirmingRelease(false);
    setWorking(true);
    setError(null);
    try {
      const hold = await cancelTicketHold(event.id, cart.hold.id, accessToken);
      request.current = null;
      saveRequest(storageKey, null);
      setCart(null);
      setPayment(null);
      setPaymentError(null);
      setNotice(hold.status === 'expired' ? 'Your ticket hold expired.' : 'Your ticket hold was released.');
      setRefresh((current) => current + 1);
    } catch (failure) {
      if (!handleProtectedError(failure)) setError(describeError(failure));
    } finally {
      setWorking(false);
    }
  }

  const totalQuantity = Object.values(quantities).reduce((total, quantity) => total + quantity, 0);
  const isProcessing = cart?.hold.status === 'processing';
  const paymentMessage = paymentError ?? payment?.message;
  const dialogStatus = paymentStatus === 'paid' ? 'paid'
    : paymentError || paymentStatus === 'failed' || paymentStatus === 'refunded' ? 'failed' : 'processing';
  const now = Date.now();
  const hasOpenTier = catalog?.tiers.some((tier) =>
    now >= Date.parse(tier.saleStartsAt) && now < Date.parse(tier.saleEndsAt) && tier.available > 0);

  return (
    <>
      <h2 className="rsvp-card__title">Tickets</h2>
      {notice && <p className="muted" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {!isPaymentOpen && paymentMessage && <p className="form-error" role="alert">{paymentMessage}</p>}
      {isPaymentOpen && <CheckoutPaymentDialog status={dialogStatus} message={paymentMessage} onClose={() => setIsPaymentOpen(false)} />}
      {payment?.status === 'paid' ? (
        <div className="ticket-checkout__cart">
          <strong>{isPaymentOpen ? 'Order confirmed' : 'Payment completed'}</strong>
          <p>{payment.ticketIds.length} {payment.ticketIds.length === 1 ? 'ticket confirmed' : 'tickets confirmed'}.</p>
          <p className="muted">Order reference {payment.id.slice(0, 8).toUpperCase()}</p>
          <Link to="/tickets" className="button button--primary">Open My tickets</Link>
          <button type="button" className="button button--ghost" onClick={() => {
            request.current = null;
            saveRequest(storageKey, null);
            setCart(null);
            setPayment(null);
            setRefresh((value) => value + 1);
          }}>Hold more tickets</button>
        </div>
      ) : payment?.status === 'processing' ? (
        <div className="ticket-checkout__cart">
          <strong>Processing payment</strong>
          <p>Your tickets are held while we confirm your payment.</p>
          {!isPaymentOpen && <button type="button" className="button button--ghost" onClick={() => setIsPaymentOpen(true)}>View payment status</button>}
        </div>
      ) : cart ? (
        <div className="ticket-checkout__cart">
          <strong>{isProcessing ? 'Payment processing' : 'Tickets held for you'}</strong>
          <p>
            {isProcessing ? 'Time remaining ' : 'You have '}
            <strong role="timer">{formatCountdown(remaining)}</strong>
            {!isProcessing && ' to make the payment.'}
          </p>
          <ul>
            {cart.hold.items.map((item) => <li key={item.tierId}>{item.quantity} × {item.name}</li>)}
          </ul>
          <p>Total <strong>{formatPrice(cart.hold.totalMinor, cart.hold.currency)}</strong></p>
          {cart.hold.status === 'active' && (
            <>
              <div className="ticket-checkout__actions">
                <button type="button" className="button button--primary" disabled={working} onClick={() => void pay()}>
                  {working ? 'Please wait…' : 'Pay'}
                </button>
                <button type="button" className="button button--ghost" disabled={working} onClick={() => setIsConfirmingRelease(true)}>
                  Release tickets
                </button>
              </div>
              <p className="muted">Simulated payment.</p>
              {isConfirmingRelease && (
                <Dialog label="Release these tickets?" className="ticket-release-dialog" onClose={() => setIsConfirmingRelease(false)}>
                  <h2 className="rsvp-card__title">Release these tickets?</h2>
                  <p className="muted">Your hold will end and the tickets will go back on sale.</p>
                  <div className="ticket-checkout__actions">
                    <button type="button" className="button button--ghost" onClick={() => setIsConfirmingRelease(false)}>
                      Keep tickets
                    </button>
                    <button type="button" className="button button--danger" onClick={() => void release()}>
                      Confirm release
                    </button>
                  </div>
                </Dialog>
              )}
            </>
          )}
        </div>
      ) : loadError ? (
        <div className="ticket-checkout__cart">
          <p className="form-error" role="alert">{loadError}</p>
          <button type="button" className="button button--ghost" onClick={() => setRefresh(refresh + 1)}>Retry</button>
        </div>
      ) : catalog ? (
        <form className="ticket-checkout__cart" onSubmit={reserve}>
          <p className="muted">Hold up to {catalog.accountLimit} tickets in one 10-minute window. Changing your cart uses the same deadline.</p>
          {retryRemaining > 0 && (
            <p>You can hold tickets again in <strong role="timer" aria-label="Time until you can hold tickets again">
              {formatCountdown(retryRemaining)}
            </strong>.</p>
          )}
          {catalog.tiers.map((tier) => {
            const quantity = quantities[tier.id] ?? 0;
            const maximum = Math.min(tier.available, catalog.accountLimit - totalQuantity + quantity);
            const isUpcoming = now < Date.parse(tier.saleStartsAt);
            const isClosed = now >= Date.parse(tier.saleEndsAt);
            return (
              <label className="ticket-checkout__tier" key={tier.id}>
                <span>
                  <strong>{tier.name}</strong>
                  <span className="muted">{formatPrice(tier.priceMinor, tier.currency)} each</span>
                  {isUpcoming && <span className="muted">Opens {new Date(tier.saleStartsAt).toLocaleString()}</span>}
                  {isClosed && <span className="muted">Sales closed</span>}
                  {!tier.available && !isUpcoming && !isClosed && <span className="muted">Sold out</span>}
                </span>
                <input type="number" className="input" aria-label={`${tier.name} quantity`} min={0} max={maximum}
                  value={quantity} disabled={working || isUpcoming || isClosed || !tier.available}
                  onChange={(change) => setQuantities({ ...quantities, [tier.id]: Math.max(0, Math.min(maximum, Math.trunc(Number(change.target.value)))) })} />
              </label>
            );
          })}
          {hasOpenTier && (
            <button type="submit" className="button button--primary button--block"
              disabled={working || retryRemaining > 0 || (!!accessToken && !totalQuantity)}>
              {working ? 'Checking tickets…' : accessToken ? 'Hold tickets' : 'Sign in to hold tickets'}
            </button>
          )}
          <button type="button" className="button button--ghost" disabled={working} onClick={() => {
            setQuantities({});
            setRefresh(refresh + 1);
          }}>Refresh availability</button>
        </form>
      ) : <p className="muted">Checking ticket availability…</p>}
    </>
  );
}
