import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import { cancelListing, getWallet, listTicket } from '../../api/ticket-wallet-api';
import { ArrowRightIcon, ArrowUpRightIcon, CheckIcon, CloseIcon, DownloadIcon, EyeIcon, RefreshIcon, TicketIcon } from '../../components/Icons';
import { Link } from '../../router/router';
import { useSession } from '../../session/SessionProvider';
import { formatTicketPrice } from '../../utils/ticket-price';
import { RotatingTicketCode } from './RotatingTicketCode';
import { prepareTicket, readOfflineWallet, saveOfflineWallet, type WalletTicket } from './ticket-wallet-storage';
import './tickets.css';

function OwnedTicket({ ticket, accessToken, offline, refresh }: {
  ticket: WalletTicket; accessToken: string; offline: boolean; refresh: () => void;
}) {
  const [showCode, setShowCode] = useState(false);
  const [offering, setOffering] = useState(false);
  const fractionDigits = new Intl.NumberFormat(undefined, { style: 'currency', currency: ticket.currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const currencyScale = 10 ** fractionDigits;
  const [amount, setAmount] = useState((ticket.faceValueMinor / currencyScale).toFixed(fractionDigits));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const max = Math.floor(ticket.faceValueMinor * 110 / 100);
  const amountMinor = Math.round(Number(amount) * currencyScale);
  const fee = Math.floor(amountMinor * ticket.resaleFeeBasisPoints / 10_000);
  const feeRate = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 }).format(ticket.resaleFeeBasisPoints / 10_000);
  const canShowCode = Boolean(ticket.credential && ticket.key && Date.parse(ticket.expiresAt) > Date.now());
  const status = ticket.redeemed ? 'used' : ticket.listingStatus ?? (canShowCode ? 'active' : 'expired');
  const statusText = {
    used: 'Checked in', pending: 'Resale payment in progress', available: 'Listed for resale',
    active: 'Ready for entry', expired: 'Expired',
  }[status];

  async function updateListing(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setOffering(false);
      refresh();
    } catch (failure) {
      setError(describeError(failure));
      if (failure instanceof ApiError && failure.status === 409) refresh();
    }
    finally { setBusy(false); }
  }

  function publishListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void updateListing(() => listTicket(ticket.id, amountMinor, ticket.resaleFeeBasisPoints, accessToken));
  }

  return (
    <article className="wallet-pass">
      <header className="wallet-pass__face">
        <div className="wallet-pass__icon"><TicketIcon /></div>
        <span className="wallet-pass__status" data-status={status}>{statusText}</span>
        <div className="wallet-pass__details">
          <h2 className="wallet-pass__title">{ticket.eventName}</h2>
          <p className="wallet-pass__tier">{ticket.tierName}</p>
          <p className="wallet-pass__price">{formatTicketPrice(ticket.faceValueMinor, ticket.currency)}</p>
        </div>
      </header>
      <div className="wallet-pass__stub">
        <div className="wallet-pass__actions">
          {canShowCode && (
            <button type="button" className="button wallet-action wallet-action--qr" aria-expanded={showCode} onClick={() => setShowCode(!showCode)}>
              <EyeIcon /> {showCode ? 'Hide QR code' : 'Show QR code'}
            </button>
          )}
          {!offline && ticket.canResell && !ticket.listingId && (
            <button type="button" className="button wallet-action wallet-action--resale" aria-expanded={offering} onClick={() => setOffering(!offering)}>
              {offering ? <CloseIcon /> : <RefreshIcon />} {offering ? 'Close resale form' : 'List for resale'}
            </button>
          )}
          {!offline && ticket.listingStatus === 'available' && ticket.listingId && (
            <button type="button" className="button wallet-action wallet-action--remove" disabled={busy} onClick={() => {
              const listingId = ticket.listingId;
              if (listingId) void updateListing(() => cancelListing(listingId, accessToken));
            }}>
              <CloseIcon /> {busy ? 'Removing…' : 'Remove from resale list'}
            </button>
          )}
        </div>
        {showCode && ticket.credential && ticket.key && (
          <RotatingTicketCode credential={ticket.credential} ticketKey={ticket.key} expiresAt={ticket.expiresAt} />
        )}
        {!offline && ticket.canResell && !ticket.listingId && offering && (
          <form className="wallet-ticket-fields" onSubmit={publishListing}>
            <label>
              Resale price
              <span className="wallet-ticket-fields__amount">
                <input className="input" type="number" min={1 / currencyScale} max={max / currencyScale} step={1 / currencyScale}
                  required value={amount} onChange={(event) => setAmount(event.target.value)} />
                <span>{ticket.currency}</span>
              </span>
            </label>
            <dl className="wallet-ticket-fields__summary">
              <div><dt>Price limit</dt><dd>{formatTicketPrice(max, ticket.currency)}</dd></div>
              <div><dt>Buyer pays</dt><dd>{formatTicketPrice(amountMinor, ticket.currency)}</dd></div>
              <div><dt>Seller fee ({feeRate})</dt><dd>{formatTicketPrice(fee, ticket.currency)}</dd></div>
              <div><dt>You receive</dt><dd>{formatTicketPrice(amountMinor - fee, ticket.currency)}</dd></div>
            </dl>
            <button type="submit" className="button wallet-action wallet-action--resale" disabled={busy}>
              {busy ? 'Publishing…' : 'Publish resale listing'} <ArrowRightIcon />
            </button>
          </form>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </article>
  );
}

export function TicketWalletPage() {
  const { session, requestSignIn, handleProtectedError } = useSession();
  const userId = session?.profile.id;
  const accessToken = session?.accessToken;
  const [wallet, setWallet] = useState<{ userId: string; tickets: WalletTicket[] } | null>(null);
  const [offline, setOffline] = useState(false);
  const [offlineNotice, setOfflineNotice] = useState<{ userId: string; state: 'saving' | 'ready' | 'unavailable' } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const tickets = wallet?.userId === userId ? wallet?.tickets ?? null : null;

  useEffect(() => {
    if (!userId) return;
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [userId]);

  useEffect(() => {
    setError(null);
    if (!userId || !accessToken) return;
    const controller = new AbortController();
    getWallet(accessToken, controller.signal).then((value) => Promise.all(value.map(prepareTicket))).then((value) => {
      if (controller.signal.aborted) return;
      setWallet({ userId, tickets: value });
      setOffline(false);
      if (value.some((ticket) => ticket.credential && ticket.key)) {
        setOfflineNotice((previous) => previous?.userId === userId && previous.state === 'ready' ? previous : { userId, state: 'saving' });
        void saveOfflineWallet(userId, value).catch(() => false).then((saved) => {
          if (!controller.signal.aborted) setOfflineNotice({ userId, state: saved ? 'ready' : 'unavailable' });
        });
      } else {
        setOfflineNotice(null);
        void saveOfflineWallet(userId, value).catch(() => undefined);
      }
    }).catch(async (failure: unknown) => {
      if (controller.signal.aborted || handleProtectedError(failure)) return;
      const cached = await readOfflineWallet(userId).catch(() => undefined);
      if (controller.signal.aborted) return;
      if (cached) { setWallet({ userId, tickets: cached }); setOffline(true); }
      else setError(describeError(failure));
    });
    return () => controller.abort();
  }, [accessToken, userId, revision, handleProtectedError]);

  const offlineState = offlineNotice?.userId === userId ? offlineNotice?.state : undefined;
  const offlineText = offline ? 'Showing saved tickets' : {
    saving: 'Saving for offline use', ready: 'Available offline', unavailable: 'Keep this page open to use tickets offline',
  }[offlineState ?? 'saving'];

  return (
    <section className="wallet-page wallet-page--passes">
      <header className="wallet-heading">
        <div>
          <h1>My tickets</h1>
          {tickets && tickets.length > 0 && (
            <div className="wallet-heading__details">
              <p>{tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}</p>
              {(offline || offlineState) && <p className="wallet-offline" role="status" data-ready={offline || offlineState === 'ready'}>
                {offline || offlineState === 'ready' ? <CheckIcon /> : <DownloadIcon />} {offlineText}
              </p>}
            </div>
          )}
        </div>
        {!offline && <Link to="/resale" className="button wallet-action wallet-action--market">
          Official resale <ArrowUpRightIcon />
        </Link>}
      </header>
      {!session && <div className="wallet-state">
        <TicketIcon />
        <button type="button" className="button wallet-action wallet-action--qr" onClick={() => requestSignIn()}>Sign in to see your tickets</button>
      </div>}
      {error && <div className="wallet-state">
        <p className="form-error" role="alert">{error}</p>
        {session && <button type="button" className="button wallet-action wallet-action--resale" onClick={() => setRevision((value) => value + 1)}>Retry loading tickets</button>}
      </div>}
      {session && !tickets && !error && <p className="wallet-state muted" role="status">Loading your tickets…</p>}
      {tickets?.length === 0 && <div className="wallet-state">
        <TicketIcon />
        <p className="muted">Your confirmed tickets will appear here.</p>
        {!offline && <Link to="/" className="button wallet-action wallet-action--resale">Discover events <ArrowRightIcon /></Link>}
      </div>}
      <div className="wallet-grid wallet-grid--passes">
        {session && tickets?.map((ticket) => <OwnedTicket key={`${ticket.id}:${ticket.version}`} ticket={ticket} accessToken={session.accessToken}
          offline={offline} refresh={() => setRevision((value) => value + 1)} />)}
      </div>
    </section>
  );
}
