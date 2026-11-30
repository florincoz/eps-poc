import { useEffect, useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import type { PaymentProviderSettingsInterface } from '../../api/interfaces/payment-provider-settings.interface';
import { getPaymentProviders, updatePaymentProvider } from '../../api/payment-providers-api';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';

const modes: Record<PaymentProviderSettingsInterface['mode'], string> = {
  healthy: 'Healthy',
  unavailable: 'Unavailable',
  rate_limited: 'Rate limited',
  timeout_before_charge: 'Timeout before charge',
  timeout_after_charge: 'Timeout after charge',
  decline: 'Decline',
};

const circuitLabels = { closed: 'Circuit closed', open: 'Circuit open', 'half-open': 'Probe available or in progress' };
const policyFields = [
  ['failureThresholdPercent', 'Failure threshold (%)', 1, 100],
  ['failureWindowSeconds', 'Rolling window (seconds)', 5, 3600],
  ['minimumOutcomes', 'Minimum outcomes', 1, 10000],
  ['cooldownSeconds', 'Time before recovery probe (seconds)', 1, 3600],
  ['verificationDelayMs', 'After-capture verification delay (ms)', 100, 30000],
] as const;

function ProviderSettings({ provider, onSaved }: {
  provider: PaymentProviderSettingsInterface;
  onSaved: (provider: PaymentProviderSettingsInterface) => void;
}) {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const [enabled, setEnabled] = useState(provider.enabled);
  const [mode, setMode] = useState(provider.mode);
  const [latency, setLatency] = useState(String(provider.latencyMs));
  const [policy, setPolicy] = useState(provider);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const { failureThresholdPercent, failureWindowSeconds, minimumOutcomes, cooldownSeconds, verificationDelayMs } = policy;
      onSaved(await updatePaymentProvider(provider.code, session.accessToken, {
        enabled, mode, latencyMs: Number(latency), failureThresholdPercent, failureWindowSeconds,
        minimumOutcomes, cooldownSeconds, verificationDelayMs,
      }));
      showToast(`${provider.name} settings saved.`, 'success');
    } catch (failure) {
      if (!handleProtectedError(failure)) setError(describeError(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel payment-provider-panel" aria-labelledby={`${provider.code}-title`}>
      <header>
        <h2 className="panel-title" id={`${provider.code}-title`}>{provider.name}</h2>
        <p className="muted">{provider.priority === 1 ? 'Primary' : 'Backup'} · {circuitLabels[provider.circuit]}</p>
        {provider.circuit === 'open' && provider.openUntil && (
          <p className="muted">Next probe after {new Date(provider.openUntil).toLocaleTimeString()}.</p>
        )}
      </header>
      <form className="payment-provider-form" onSubmit={save}>
        <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Enabled for routing</label>
        <label className="field">
          <span className="field__label">Simulated response</span>
          <select className="input" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}>
            {Object.entries(modes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <fieldset className="payment-provider-form">
          <legend>Circuit breaker and verification</legend>
          {policyFields.map(([key, label, min, max]) => (
            <label className="field" key={key}>
              <span className="field__label">{label}</span>
              <input className="input" type="number" min={min} max={max} step="1" required value={policy[key] || ''}
                onChange={(event) => setPolicy({ ...policy, [key]: Number(event.target.value) })} />
            </label>
          ))}
          <p className="muted">After a timeout following capture, the original provider verifies the payment before the checkout can finish.</p>
        </fieldset>
        <label className="field">
          <span className="field__label">Response delay in milliseconds</span>
          <input className="input" type="number" min="100" max="10000" step="1" required value={latency}
            onChange={(event) => setLatency(event.target.value)} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="button button--primary" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
      </form>
    </section>
  );
}

export function PaymentProvidersPage() {
  const { session, handleProtectedError } = useOfficeSession();
  const accessToken = session?.accessToken;
  const [providers, setProviders] = useState<PaymentProviderSettingsInterface[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    getPaymentProviders(accessToken, controller.signal).then((value) => {
      if (!controller.signal.aborted) { setProviders(value); setError(null); }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !handleProtectedError(failure)) setError(describeError(failure));
    });
    return () => controller.abort();
  }, [accessToken, handleProtectedError, refresh]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="display display--page">Payment providers</h1>
          <p className="muted">Configure mock responses and inspect routing circuit status.</p>
        </div>
        <button type="button" className="button button--quiet" onClick={() => setRefresh((value) => value + 1)}>Refresh status</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!error && providers.length === 0 && <p className="muted" role="status">Loading payment providers…</p>}
      {providers.map((provider) => (
        <ProviderSettings key={JSON.stringify([provider.code, provider.mode, provider.latencyMs, provider.enabled, ...policyFields.map(([key]) => provider[key])])} provider={provider}
          onSaved={(saved) => setProviders((current) => current.map((item) => item.code === saved.code ? saved : item))} />
      ))}
    </div>
  );
}
