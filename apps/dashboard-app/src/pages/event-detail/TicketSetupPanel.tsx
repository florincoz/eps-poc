import { useEffect, useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import type { TicketSetupInterface } from '../../api/interfaces/ticket-setup.interface';
import { getTicketSetup, openTicketSales, saveTicketTiers } from '../../api/ticket-setup-api';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { formatMoney } from '../../utils/money-format';
import { fromZonedInputValue, toZonedInputValue } from '../../utils/zoned-time';

const emptyTier = { name: '', capacity: '', priceMinor: '', saleStartsAt: '', saleEndsAt: '' };
type TierDraft = typeof emptyTier & { id: string };

export function TicketSetupPanel({ eventId, timeZone, published }: { eventId: string; timeZone: string; published: boolean }) {
  const { session, handleProtectedError } = useMerchantSession();
  const accessToken = session?.accessToken ?? '';
  const [setup, setSetup] = useState<TicketSetupInterface | null>(null);
  const [tiers, setTiers] = useState<TierDraft[]>([]);
  const [currency, setCurrency] = useState('RON');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getTicketSetup(eventId, accessToken, controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setSetup(value);
      setCurrency(value.tiers[0]?.currency ?? 'RON');
      setTiers(value.tiers.map((tier) => ({
        id: tier.id, name: tier.name, capacity: String(tier.capacity), priceMinor: String(tier.priceMinor),
        saleStartsAt: toZonedInputValue(tier.saleStartsAt, timeZone),
        saleEndsAt: toZonedInputValue(tier.saleEndsAt, timeZone),
      })));
      setError(null);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !handleProtectedError(failure)) setError(describeError(failure));
    });
    return () => controller.abort();
  }, [eventId, accessToken, handleProtectedError, reload, timeZone]);

  function changeTier(id: string, field: keyof typeof emptyTier, value: string) {
    setTiers((current) => current.map((tier) => tier.id === id ? { ...tier, [field]: value } : tier));
    setDirty(true);
    setMessage(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const saved = await saveTicketTiers(eventId, accessToken, tiers.map((tier) => ({
        name: tier.name, capacity: Number(tier.capacity), priceMinor: Number(tier.priceMinor), currency,
        saleStartsAt: fromZonedInputValue(tier.saleStartsAt, timeZone),
        saleEndsAt: fromZonedInputValue(tier.saleEndsAt, timeZone),
      })));
      setSetup(saved);
      setDirty(false);
      setMessage('Ticket tiers saved.');
    } catch (failure) {
      if (!handleProtectedError(failure)) setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function enable() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setSetup(await openTicketSales(eventId, accessToken));
      setMessage('Paid ticket sales are enabled.');
    } catch (failure) {
      if (!handleProtectedError(failure)) setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="ticket-setup-title">
      <h2 className="panel-title" id="ticket-setup-title">Paid tickets</h2>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {!setup && (error
        ? <button className="button button--quiet" type="button" onClick={() => setReload(reload + 1)}>Retry</button>
        : <p className="muted">Loading ticket tiers…</p>)}
      {setup?.enabled && (
        <>
          <p className="muted">Sales enabled. Tier settings are locked.</p>
          <ul className="ticket-setup-summary">
            {setup.tiers.map((tier) => (
              <li key={tier.id}>
                <strong>{tier.name}</strong> · {tier.capacity} tickets · {formatMoney(tier.priceMinor, tier.currency)}
              </li>
            ))}
          </ul>
        </>
      )}
      {setup && !setup.enabled && (
        <form className="ticket-setup-form" onSubmit={save}>
          {tiers.length > 0 && (
            <label className="field">
              <span className="field__label">Currency code</span>
              <input className="input" value={currency} required pattern="[A-Z]{3}" maxLength={3} disabled={busy}
                onChange={(event) => { setCurrency(event.target.value.toUpperCase()); setDirty(true); }} />
            </label>
          )}
          {tiers.map((tier, index) => (
            <fieldset className="ticket-setup-tier" key={tier.id} disabled={busy}>
              <legend>Ticket tier {index + 1}</legend>
              <label className="field">
                <span className="field__label">Name</span>
                <input className="input" value={tier.name} required maxLength={120}
                  onChange={(event) => changeTier(tier.id, 'name', event.target.value)} />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span className="field__label">Capacity</span>
                  <input className="input" type="number" value={tier.capacity} min={1} max={2147483647} required
                    onChange={(event) => changeTier(tier.id, 'capacity', event.target.value)} />
                </label>
                <label className="field">
                  <span className="field__label">Price in minor units</span>
                  <input className="input" type="number" value={tier.priceMinor} min={1} max={2147483647} required
                    onChange={(event) => changeTier(tier.id, 'priceMinor', event.target.value)} />
                </label>
              </div>
              <div className="form-grid">
                <label className="field">
                  <span className="field__label">Sale starts ({timeZone})</span>
                  <input className="input" type="datetime-local" value={tier.saleStartsAt} required
                    onChange={(event) => changeTier(tier.id, 'saleStartsAt', event.target.value)} />
                </label>
                <label className="field">
                  <span className="field__label">Sale ends ({timeZone})</span>
                  <input className="input" type="datetime-local" value={tier.saleEndsAt} required
                    onChange={(event) => changeTier(tier.id, 'saleEndsAt', event.target.value)} />
                </label>
              </div>
              <button type="button" className="button button--quiet" onClick={() => {
                setTiers(tiers.filter(({ id }) => id !== tier.id));
                setDirty(true);
              }}>Remove tier</button>
            </fieldset>
          ))}
          <div className="ticket-setup-actions">
            <button type="button" className="button button--quiet" disabled={busy || tiers.length >= 20} onClick={() => {
              setTiers([...tiers, { ...emptyTier, id: crypto.randomUUID() }]);
              setDirty(true);
              setMessage(null);
            }}>Add tier</button>
            <button type="submit" className="button button--primary" disabled={busy || !dirty}>Save tiers</button>
          </div>
          <p className="muted">
            {published ? 'Enabling sales locks the tier settings.' : 'Publish this event before enabling paid sales.'}
          </p>
          <button type="button" className="button button--primary" disabled={busy || dirty || !published || !setup.tiers.length}
            onClick={() => void enable()}>Enable paid sales</button>
        </form>
      )}
    </section>
  );
}
