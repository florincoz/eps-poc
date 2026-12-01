import { useEffect, useState } from 'react';
import { describeError } from '../../api/api-client';
import type { ResaleListingInterface } from '../../api/interfaces/resale-listing.interface';
import { listResale, resalePayment, startResalePayment } from '../../api/ticket-wallet-api';
import { CheckoutPaymentDialog } from '../../components/CheckoutPaymentDialog';
import { Dialog } from '../../components/Dialog';
import { Link } from '../../router/router';
import { useSession } from '../../session/SessionProvider';
import { formatTicketPrice } from '../../utils/ticket-price';
import { saveLatestWallet } from './ticket-wallet-storage';
import './tickets.css';

type PendingPurchase = { listingId: string; requestId: string };
type ListingSelection = { listing: ResaleListingInterface; verifyAfterSignIn: boolean };

function savedPurchase(key: string): PendingPurchase | null {
  try { return JSON.parse(sessionStorage.getItem(key) ?? 'null'); }
  catch { return null; }
}

function savePurchase(key: string, value: PendingPurchase | null) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch { /* The checkout can continue in this tab. */ }
}

function Marketplace({ eventId, storageKey, selected, setSelected }: {
  eventId?: string;
  storageKey: string;
  selected: ListingSelection | null;
  setSelected: (selection: ListingSelection | null) => void;
}) {
  const { session, requestSignIn, handleProtectedError } = useSession();
  const accessToken = session?.accessToken;
  const userId = session?.profile.id;
  const [listings, setListings] = useState<ResaleListingInterface[] | null>(null);
  const [pending, setPending] = useState<PendingPurchase | null>(() => savedPurchase(storageKey));
  const [starting, setStarting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [after, setAfter] = useState<string>();
  const [hasMore, setHasMore] = useState(false);
  const [loadingListings, setLoadingListings] = useState(true);
  const [paid, setPaid] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(Boolean(pending));
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const purchaseListing = selected && !selected.verifyAfterSignIn && !selected.listing.isOwnListing ? selected.listing : null;

  useEffect(() => {
    if (paid && userId && accessToken) {
      void saveLatestWallet(userId, accessToken).catch(() => undefined);
    }
  }, [accessToken, paid, userId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingListings(true);
    listResale({ eventId, after, accessToken, signal: controller.signal }).then((value) => {
      if (controller.signal.aborted) return;
      setListings((previous) => after ? [...(previous ?? []), ...value] : value);
      setHasMore(value.length === 100);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !handleProtectedError(failure)) setError(describeError(failure));
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingListings(false);
    });
    return () => controller.abort();
  }, [eventId, after, refresh, accessToken, handleProtectedError]);

  useEffect(() => {
    if (!selected?.verifyAfterSignIn || !accessToken) return;
    const controller = new AbortController();
    listResale({ listingId: selected.listing.id, accessToken, signal: controller.signal }).then(([listing]) => {
      if (controller.signal.aborted) return;
      if (!listing || listing.isOwnListing) {
        setSelected(null);
        setSelectionNotice(listing ? 'This is your listing. You can manage it in My tickets.' : 'This ticket is no longer available.');
      } else {
        setSelected({ listing, verifyAfterSignIn: false });
      }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !handleProtectedError(failure)) {
        setSelected(null);
        setError(describeError(failure));
      }
    });
    return () => controller.abort();
  }, [selected, accessToken, setSelected, handleProtectedError]);

  useEffect(() => {
    if (!pending || !accessToken || starting) return;
    const { listingId } = pending;
    const token = accessToken;
    const controller = new AbortController();
    let timer: number;
    function schedule() { timer = window.setTimeout(() => void poll(), 650); }
    async function poll() {
      try {
        const status = await resalePayment(listingId, token, controller.signal);
        if (controller.signal.aborted) return;
        if (status?.status === 'processing') { schedule(); return; }
        setPending(null);
        savePurchase(storageKey, null);
        setPaid(status?.status === 'paid');
        setPaymentError((previous) => status?.status === 'paid' ? null : status?.message ?? previous ?? 'Please try again.');
        setAfter(undefined);
        setRefresh((value) => value + 1);
      } catch (failure) {
        if (!controller.signal.aborted && !handleProtectedError(failure)) schedule();
      }
    }
    schedule();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [pending, accessToken, starting, storageKey, handleProtectedError]);

  async function buy() {
    if (!purchaseListing || !accessToken || starting) return;
    const purchase = { listingId: purchaseListing.id, requestId: crypto.randomUUID() };
    setSelected(null);
    setStarting(true);
    setPaid(false);
    setPaymentError(null);
    setIsPaymentOpen(true);
    setPending(purchase);
    savePurchase(storageKey, purchase);
    try { await startResalePayment(purchase.listingId, purchase.requestId, accessToken); }
    catch (failure) {
      if (!handleProtectedError(failure)) setPaymentError(describeError(failure));
    } finally { setStarting(false); }
  }

  return (
    <section className="wallet-page">
      <h1 className="display">Official resale</h1>
      <p className="muted">The total price is capped at 110% of face value. A confirmed transfer gives the buyer a new admission credential.</p>
      <Link to="/tickets" className="text-link">My tickets</Link>
      {pending && !isPaymentOpen && <button type="button" className="button button--ghost" onClick={() => setIsPaymentOpen(true)}>View payment status</button>}
      {paid && !isPaymentOpen && <p role="status">Payment completed. Your ticket is in <Link to="/tickets" className="text-link">My tickets</Link>.</p>}
      {paymentError && !pending && !isPaymentOpen && <p className="form-error" role="alert">{paymentError}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {selectionNotice && <p role="status">{selectionNotice}</p>}
      {!listings && !error && <p className="muted">Loading available tickets…</p>}
      {listings?.length === 0 && <p>No resale tickets are available right now.</p>}
      <div className="wallet-grid">
        {listings?.map((listing) => (
          <article className="rsvp-card wallet-ticket" key={listing.id}>
            <h2 className="rsvp-card__title">{listing.eventName}</h2>
            <p>{listing.tierName} · {new Date(listing.startsAt).toLocaleDateString()}</p>
            <p className="muted">Face value {formatTicketPrice(listing.faceValueMinor, listing.currency)}</p>
            {listing.isOwnListing ? (
              <>
                <p className="wallet-listing-owner">Your listing · {formatTicketPrice(listing.priceMinor, listing.currency)}</p>
                <Link to="/tickets" className="button wallet-action wallet-action--resale">Manage listing</Link>
              </>
            ) : (
              <button type="button" className="button button--primary" disabled={Boolean(pending)} onClick={() => {
                setSelectionNotice(null);
                if (!accessToken) requestSignIn({
                  reason: 'Sign in to buy an official resale ticket.',
                  eventId: listing.eventId,
                  onSignedIn: () => setSelected({ listing, verifyAfterSignIn: true }),
                });
                else setSelected({ listing, verifyAfterSignIn: false });
              }}>Buy for {formatTicketPrice(listing.priceMinor, listing.currency)}</button>
            )}
          </article>
        ))}
      </div>
      {hasMore && <button type="button" className="button button--ghost" disabled={loadingListings} onClick={() => {
        const next = listings?.at(-1)?.id;
        if (next === after) setRefresh((value) => value + 1);
        else setAfter(next);
      }}>{loadingListings ? 'Loading tickets…' : 'Load more tickets'}</button>}
      {purchaseListing && accessToken && (
        <Dialog label="Buy resale ticket?" className="ticket-release-dialog" onClose={() => setSelected(null)}>
          <h2 className="rsvp-card__title">Buy resale ticket?</h2>
          <p>{purchaseListing.eventName} · {purchaseListing.tierName} · {formatTicketPrice(purchaseListing.priceMinor, purchaseListing.currency)}</p>
          <div className="ticket-checkout__actions">
            <button type="button" className="button button--ghost" onClick={() => setSelected(null)}>Cancel</button>
            <button type="button" className="button button--primary" onClick={() => void buy()}>Pay</button>
          </div>
        </Dialog>
      )}
      {isPaymentOpen && <CheckoutPaymentDialog status={paid ? 'paid' : pending ? 'processing' : 'failed'} message={paymentError} onClose={() => setIsPaymentOpen(false)} />}
    </section>
  );
}

export function ResaleMarketplacePage({ eventId }: { eventId?: string }) {
  const { session } = useSession();
  const [selected, setSelected] = useState<ListingSelection | null>(null);
  const storageKey = `eps:resale-payment:${session?.profile.id ?? 'guest'}`;
  return <Marketplace eventId={eventId} key={`${storageKey}:${eventId ?? ''}`} storageKey={storageKey}
    selected={selected} setSelected={setSelected} />;
}
