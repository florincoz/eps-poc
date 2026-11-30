import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import type { TicketFeeRateInterface } from '../../api/interfaces/ticket-fee-rate.interface';
import type { TicketFeeSettingsInterface } from '../../api/interfaces/ticket-fee-settings.interface';
import { getTicketFee, updateTicketFee, type TicketFeeScope } from '../../api/ticket-fees-api';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';

function fractionDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

function feeAmount({ currency, perTicketMinor }: TicketFeeRateInterface): string {
  const places = fractionDigits(currency);
  if (places === 0) {
    return perTicketMinor;
  }
  const digits = perTicketMinor.padStart(places + 1, '0');
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

function feeInMinorUnits(raw: string, currency: string): number | null {
  const value = raw.trim().replace(',', '.');
  const places = fractionDigits(currency);
  const [whole, fraction = ''] = value.split('.');
  if (!/^\d+(?:\.\d+)?$/.test(value) || fraction.length > places) {
    return null;
  }
  const minor = Number(whole + fraction.padEnd(places, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function TicketFeesPanel({ eventId, merchantId }: { eventId: string; merchantId: string }) {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const [scope, setScope] = useState<TicketFeeScope>('events');
  const [settings, setSettings] = useState<TicketFeeSettingsInterface | null>(null);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('RON');
  const [error, setError] = useState<string | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const id = scope === 'events' ? eventId : merchantId;

  useEffect(() => {
    const request = new AbortController();
    setSettings(null);
    setError(null);
    getTicketFee(scope, id, accessToken, request.signal)
      .then((current) => {
        if (!request.signal.aborted) {
          setSettings(current);
          setAmount(current.configuredFee ? feeAmount(current.configuredFee) : '');
          setCurrency(current.effectiveFee?.currency ?? 'RON');
        }
      })
      .catch((failure: unknown) => {
        if (request.signal.aborted || handleProtectedError(failure)) {
          return;
        }
        if (failure instanceof ApiError && failure.status === 403) {
          setAllowed(false);
        } else {
          setError(describeError(failure));
        }
      });
    return () => request.abort();
  }, [scope, id, accessToken, attempt, handleProtectedError]);

  async function save(clear = false) {
    const code = currency.trim().toUpperCase();
    const perTicketMinor = !clear && /^[A-Z]{3}$/.test(code) ? feeInMinorUnits(amount, code) : null;
    if (!clear && perTicketMinor === null) {
      setError('Enter a valid amount and a three-letter currency code.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateTicketFee(
        scope, id, accessToken, perTicketMinor === null ? null : { currency: code, perTicketMinor },
      );
      setSettings(updated);
      setAmount(updated.configuredFee ? feeAmount(updated.configuredFee) : '');
      setCurrency(updated.effectiveFee?.currency ?? 'RON');
      showToast(clear ? 'Ticket fee cleared.' : 'Ticket fee saved.');
    } catch (failure) {
      if (!handleProtectedError(failure)) {
        setError(describeError(failure));
      }
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save();
  }

  function selectScope(nextScope: TicketFeeScope) {
    setScope(nextScope);
    setSettings(null);
    setError(null);
  }

  if (!allowed) {
    return null;
  }

  const activeFee = settings?.effectiveFee;
  return (
    <section className="panel" aria-label="Ticket fees">
      <div className="panel__header">
        <h2 className="panel-title">Ticket fees</h2>
        <span className="muted">Applies to future paid tickets. Refunded tickets reverse their original fee.</span>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            Fee setting
            <select className="input" value={scope} onChange={(event) => selectScope(event.target.value as TicketFeeScope)}
              disabled={saving}>
              <option value="events">This event</option>
              <option value="organizers">Organizer default</option>
            </select>
          </label>
          <label className="field">
            Amount per paid ticket
            <input className="input" value={amount} onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal" placeholder="0.00" disabled={!settings || saving} required />
          </label>
          <label className="field">
            Currency
            <input className="input" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())}
              maxLength={3} disabled={!settings || saving} required />
          </label>
        </div>
        {settings && (
          <p className="muted">
            {activeFee
              ? `Current fee is ${feeAmount(activeFee)} ${activeFee.currency} per paid ticket, using the ${
                activeFee.source === 'event' ? 'event override' : 'organizer default'
              }.`
              : 'No fee is set for this scope.'}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {!settings && !error && <p className="muted" role="status">Loading ticket fee…</p>}
        <div className="form-actions">
          {settings ? (
            <>
              <button type="submit" className="button button--primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save fee'}
              </button>
              {settings.configuredFee && (
                <button type="button" className="button button--ghost" onClick={() => void save(true)} disabled={saving}>
                  {scope === 'events' ? 'Use organizer default' : 'Clear organizer fee'}
                </button>
              )}
            </>
          ) : error ? (
            <button type="button" className="button button--ghost" onClick={() => setAttempt(attempt + 1)}>Try again</button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
