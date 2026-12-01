import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import type { TicketFeeRateInterface } from '../../api/interfaces/ticket-fee-rate.interface';
import type { TicketFeeSettingsInterface } from '../../api/interfaces/ticket-fee-settings.interface';
import { getTicketFee, updateTicketFee, type TicketFeeScope } from '../../api/ticket-fees-api';
import { WarningIcon } from '../../components/Icons';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';

const commonCurrencies = ['RON', 'EUR', 'USD', 'GBP', 'HUF', 'BGN', 'PLN', 'CZK', 'CHF'];
const allCurrencies = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency') : commonCurrencies;

function fractionDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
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

function formatFee(rate: TicketFeeRateInterface): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: rate.currency }).format(Number(feeAmount(rate)));
  } catch {
    return `${feeAmount(rate)} ${rate.currency}`;
  }
}

function formatSince(isoDate: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(
    new Date(isoDate),
  );
}

function FeeEditor({
  scope,
  targetId,
  title,
  description,
  configured,
  defaultCurrency,
  allowExempt,
  clearLabel,
  clearMessage,
  onUpdated,
}: {
  scope: TicketFeeScope;
  targetId: string;
  title: string;
  description: string;
  configured: TicketFeeRateInterface | null;
  defaultCurrency: string;
  allowExempt: boolean;
  clearLabel: string;
  clearMessage: string;
  onUpdated: (settings: TicketFeeSettingsInterface, message: string) => void;
}) {
  const { session, handleProtectedError } = useOfficeSession();
  const accessToken = session?.accessToken ?? '';
  const [amount, setAmount] = useState(configured ? feeAmount(configured) : '');
  const [currency, setCurrency] = useState(configured?.currency ?? defaultCurrency);
  const [pending, setPending] = useState<'save' | 'exempt' | 'clear' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const configuredKey = configured ? `${configured.currency}:${configured.perTicketMinor}:${configured.effectiveAt}` : 'none';

  useEffect(() => {
    setAmount(configured ? feeAmount(configured) : '');
    setCurrency(configured?.currency ?? defaultCurrency);
    setError(null);
    // Reset the form whenever the saved fee changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configuredKey, defaultCurrency]);

  const perTicketMinor = feeInMinorUnits(amount, currency);
  const isUnchanged = Boolean(configured) && configured?.currency === currency && configured?.perTicketMinor === String(perTicketMinor);
  const isExempt = configured?.perTicketMinor === '0';
  const currencyOptions = [...new Set([currency, ...commonCurrencies])];

  async function send(kind: 'save' | 'exempt' | 'clear', body: { currency: string; perTicketMinor: number } | null, message: string) {
    setPending(kind);
    setError(null);
    try {
      onUpdated(await updateTicketFee(scope, targetId, accessToken, body), message);
    } catch (failure) {
      if (!handleProtectedError(failure)) {
        setError(describeError(failure));
      }
    } finally {
      setPending(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (perTicketMinor === null) {
      setError(`Enter an amount with at most ${fractionDigits(currency)} decimal places.`);
      return;
    }
    void send('save', { currency, perTicketMinor }, `${title} saved.`);
  }

  return (
    <form className="fee-editor" onSubmit={handleSubmit}>
      <header className="fee-editor__header">
        <h3>{title}</h3>
        <span className={`fee-editor__state ${configured ? 'is-set' : ''}`}>
          {configured ? (isExempt ? 'Exempt' : formatFee(configured)) : 'Not set'}
        </span>
      </header>
      <p className="fee-editor__description">
        {description}
        {configured && <> Set {formatSince(configured.effectiveAt)}.</>}
      </p>
      <div className="fee-editor__fields">
        <div className="field">
          <label className="field__label" htmlFor={`${scope}-fee-amount`}>
            Fee per paid ticket
          </label>
          <input
            id={`${scope}-fee-amount`}
            className="input"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            placeholder={fractionDigits(currency) ? '0.00' : '0'}
            disabled={pending !== null}
            required
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${scope}-fee-currency`}>
            Currency
          </label>
          <select
            id={`${scope}-fee-currency`}
            className="input"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            disabled={pending !== null}
          >
            <optgroup label="Common">
              {currencyOptions.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </optgroup>
            <optgroup label="All currencies">
              {allCurrencies
                .filter((code) => !currencyOptions.includes(code))
                .map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
            </optgroup>
          </select>
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          <WarningIcon /> {error}
        </p>
      )}
      <div className="fee-editor__actions">
        <button type="submit" className="button button--primary button--small" disabled={pending !== null || isUnchanged || !amount.trim()}>
          {pending === 'save' ? <span className="spinner spinner--dark" /> : 'Save fee'}
        </button>
        {allowExempt && !isExempt && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void send('exempt', { currency, perTicketMinor: 0 }, 'This event is now exempt from ticket fees.')}
            disabled={pending !== null}
          >
            {pending === 'exempt' ? <span className="spinner" /> : 'Exempt this event'}
          </button>
        )}
        {configured && (
          <button
            type="button"
            className="button button--quiet button--small"
            onClick={() => void send('clear', null, clearMessage)}
            disabled={pending !== null}
          >
            {pending === 'clear' ? <span className="spinner" /> : clearLabel}
          </button>
        )}
      </div>
    </form>
  );
}

export function TicketFeesPanel({ eventId, merchantId }: { eventId: string; merchantId: string }) {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const [eventSettings, setEventSettings] = useState<TicketFeeSettingsInterface | null>(null);
  const [organizerSettings, setOrganizerSettings] = useState<TicketFeeSettingsInterface | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setStatus('loading');
    setError(null);
    Promise.all([
      getTicketFee('events', eventId, accessToken, request.signal),
      getTicketFee('organizers', merchantId, accessToken, request.signal),
    ])
      .then(([eventFee, organizerFee]) => {
        setEventSettings(eventFee);
        setOrganizerSettings(organizerFee);
        setStatus('ready');
      })
      .catch((failure: unknown) => {
        if (request.signal.aborted || handleProtectedError(failure)) {
          return;
        }
        if (failure instanceof ApiError && failure.status === 403) {
          setStatus('forbidden');
          return;
        }
        setError(describeError(failure));
        setStatus('error');
      });
    return () => request.abort();
  }, [eventId, merchantId, accessToken, attempt, handleProtectedError]);

  if (status === 'forbidden') {
    return null;
  }

  async function refreshEventFee() {
    const controller = new AbortController();
    try {
      setEventSettings(await getTicketFee('events', eventId, accessToken, controller.signal));
    } catch {
      setAttempt((count) => count + 1);
    }
  }

  const effective = eventSettings?.effectiveFee ?? null;
  const defaultCurrency = effective?.currency ?? organizerSettings?.configuredFee?.currency ?? 'RON';
  const sourceLabel = !effective
    ? 'No fee'
    : effective.perTicketMinor === '0'
      ? 'Exempt'
      : effective.source === 'event'
        ? 'Event override'
        : 'Organizer default';

  return (
    <section className="panel fee-panel" aria-labelledby="ticket-fees-title">
      <div className="panel__header">
        <h2 id="ticket-fees-title" className="panel-title">
          Primary ticket fees
        </h2>
        <span className="muted">Changes apply to tickets paid from now on. Refunded tickets reverse their original fee.</span>
      </div>

      {status === 'loading' && <div className="skeleton" style={{ height: 180 }} />}

      {status === 'error' && (
        <div className="form-error" role="alert">
          <WarningIcon /> <span>{error}</span>
          <button type="button" className="text-button" onClick={() => setAttempt((count) => count + 1)}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && eventSettings && organizerSettings && (
        <>
          <div className="fee-summary">
            <div>
              <p className="fee-summary__label">Fee on new paid tickets</p>
              <p className="fee-summary__value">{effective ? formatFee(effective) : 'None'}</p>
              {effective && <p className="fee-summary__since">Since {formatSince(effective.effectiveAt)}</p>}
            </div>
            <span className={`fee-summary__source fee-summary__source--${sourceLabel.toLowerCase().replace(/\s+/g, '-')}`}>
              {sourceLabel}
            </span>
          </div>

          <div className="fee-editors">
            <FeeEditor
              scope="events"
              targetId={eventId}
              title="Event override"
              description="Applies to this event only and takes priority over the organizer default."
              configured={eventSettings.configuredFee}
              defaultCurrency={defaultCurrency}
              allowExempt
              clearLabel="Use organizer default"
              clearMessage="This event now uses the organizer default."
              onUpdated={(updated, message) => {
                setEventSettings(updated);
                showToast(message);
              }}
            />
            <FeeEditor
              scope="organizers"
              targetId={merchantId}
              title="Organizer default"
              description="Applies to every event by this organizer that has no override."
              configured={organizerSettings.configuredFee}
              defaultCurrency={defaultCurrency}
              allowExempt={false}
              clearLabel="Clear organizer default"
              clearMessage="Organizer default cleared."
              onUpdated={(updated, message) => {
                setOrganizerSettings(updated);
                showToast(message);
                void refreshEventFee();
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}
