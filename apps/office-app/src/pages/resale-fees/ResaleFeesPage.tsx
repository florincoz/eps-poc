import { useEffect, useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import type { ResaleFeeSettingsInterface } from '../../api/interfaces/resale-fee-settings.interface';
import { getResaleFee, updateResaleFee } from '../../api/resale-fee-api';
import { Link } from '../../router/router';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';
import { formatDateTime } from '../../utils/event-format';

export function ResaleFeesPage() {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const accessToken = session?.accessToken;
  const [settings, setSettings] = useState<ResaleFeeSettingsInterface | null>(null);
  const [percent, setPercent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  function apply(settings: ResaleFeeSettingsInterface) {
    setSettings(settings);
    setPercent(String(settings.rateBasisPoints / 100));
  }

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setError(null);
    getResaleFee(accessToken, controller.signal).then((value) => {
      if (!controller.signal.aborted) apply(value);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !handleProtectedError(failure)) setError(describeError(failure));
    });
    return () => controller.abort();
  }, [accessToken, handleProtectedError, refresh]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || saving) return;
    const value = Number(percent);
    if (!/^(?:\d+|\d*\.\d{1,2})$/.test(percent) || value < 0 || value > 100) {
      setError('Enter a percentage from 0 to 100 with up to two decimal places.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      apply(await updateResaleFee(accessToken, Math.round(value * 100)));
      showToast('Resale fee saved.', 'success');
    } catch (failure) {
      if (!handleProtectedError(failure)) setError(describeError(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1 className="display display--page">Resale fees</h1>
          <p className="muted">Set the seller fee for new official resale listings.</p>
        </div>
        <Link to="/analytics" className="button button--quiet">View fee revenue</Link>
      </header>
      <section className="panel payment-provider-panel" aria-labelledby="seller-fee-title">
        <h2 className="panel-title" id="seller-fee-title">Marketplace seller fee</h2>
        <p className="muted">The buyer pays the listed price. The seller receives that price less the fee. Published listings keep the fee quoted at publication.</p>
        {settings ? (
          <form className="payment-provider-form" onSubmit={save}>
            <label className="field">
              <span className="field__label">Seller fee (%)</span>
              <input className="input" type="number" min="0" max="100" step="0.01" value={percent}
                onChange={(event) => setPercent(event.target.value)} required disabled={saving} />
            </label>
            <p className="muted">Last saved {formatDateTime(settings.updatedAt)}</p>
            <button type="submit" className="button button--primary" disabled={saving || !percent || Math.round(Number(percent) * 100) === settings.rateBasisPoints}>
              {saving ? 'Saving…' : 'Save fee'}
            </button>
          </form>
        ) : !error && <p className="muted" role="status">Loading resale fee…</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {error && !settings && <button type="button" className="button button--quiet" onClick={() => setRefresh((value) => value + 1)}>Retry</button>}
      </section>
    </div>
  );
}
