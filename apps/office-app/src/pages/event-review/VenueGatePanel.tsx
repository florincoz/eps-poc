import { useState } from 'react';
import { describeError, requestJson } from '../../api/api-client';
import { Dialog } from '../../components/Dialog';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';

type RosterPackage = { revision: number; frozen: boolean };
type ScanImport = { imported: number; through: number };

export function VenueGatePanel({ eventId, frozen, onFinalize }: { eventId: string; frozen: boolean; onFinalize: () => void }) {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const [coordinatorKey, setCoordinatorKey] = useState('');
  const [revision, setRevision] = useState('0');
  const [isConfirming, setIsConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const path = `/gates/${eventId}`;
  const hasRosterInputs = Boolean(coordinatorKey.trim()) && /^\d+$/.test(revision) && Number(revision) <= 2_147_483_647;

  async function download(finalize: boolean) {
    setPending(true);
    setResult('');
    setError('');
    try {
      const roster = await requestJson<RosterPackage>(`${path}/package`, {
        method: 'POST', accessToken: session?.accessToken,
        body: { coordinatorKey: coordinatorKey.trim(), sinceRevision: Number(revision), finalize },
      });
      const url = URL.createObjectURL(new Blob([JSON.stringify(roster)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `venue-roster-${eventId}-${roster.revision}${roster.frozen ? '-final' : ''}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setResult(`Roster revision ${roster.revision} downloaded. Import it on the venue coordinator.`);
      setIsConfirming(false);
      if (roster.frozen && !frozen) onFinalize();
    } catch (reason) {
      if (!handleProtectedError(reason)) setError(describeError(reason));
      setIsConfirming(false);
    } finally { setPending(false); }
  }

  async function upload(file: File) {
    setPending(true);
    setResult('');
    setError('');
    try {
      if (file.size > 99_000) throw new Error('Choose a signed scan batch exported by the venue coordinator.');
      const body: unknown = JSON.parse(await file.text());
      const report = await requestJson<ScanImport>(`${path}/scans`, {
        method: 'POST', accessToken: session?.accessToken, body,
      });
      setResult(`${report.imported} new scans imported. Synced through scan ${report.through}.`);
      showToast('Venue scans synchronized.');
    } catch (reason) {
      if (!handleProtectedError(reason)) setError(describeError(reason));
    } finally { setPending(false); }
  }

  return (
    <section className="panel" aria-busy={pending}>
      <h2 className="panel-title">Venue check-in</h2>
      <p className="muted">
        {frozen ? 'The venue roster is finalized. You can re-download it or import the coordinator’s scans.'
          : 'Download an encrypted roster for the venue coordinator. Finalize it when sales and resale can close and the gates are ready.'}
      </p>
      <form onSubmit={(event) => { event.preventDefault(); void download(false); }}>
        <div className="fee-editor__fields">
          <label className="field">
            <span className="field__label">Venue coordinator public key</span>
            <input className="input" value={coordinatorKey} onChange={(event) => setCoordinatorKey(event.target.value)} required maxLength={2048} />
          </label>
          <label className="field">
            <span className="field__label">Last imported revision (0 for a full roster)</span>
            <input className="input" type="number" min="0" max="2147483647" step="1" value={revision} onChange={(event) => setRevision(event.target.value)} required />
          </label>
        </div>
        <div className="confirm-dialog__actions">
          <button type="submit" className="button button--ghost" disabled={pending || !hasRosterInputs}>Download roster</button>
          {!frozen && <button type="button" className="button button--primary" disabled={pending || !hasRosterInputs} onClick={() => setIsConfirming(true)}>Finalize roster</button>}
        </div>
      </form>
      {frozen && <label className="field">
        <span className="field__label">Import a signed scan batch</span>
        <input className="input" type="file" accept=".json,application/json" disabled={pending} onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }} />
      </label>}
      {result && <p role="status">{result}</p>}
      {error && <p role="alert">{error}</p>}
      {isConfirming && <Dialog label="Finalize venue roster" onClose={() => !pending && setIsConfirming(false)} className="confirm-dialog">
        <h2 className="panel-title">Finalize the venue roster?</h2>
        <p>Finalizing closes ticket sales and resale for this event. Import the final roster on the coordinator before scanning.</p>
        <div className="confirm-dialog__actions">
          <button type="button" className="button button--quiet" disabled={pending} onClick={() => setIsConfirming(false)}>Cancel</button>
          <button type="button" className="button button--primary" disabled={pending} onClick={() => void download(true)}>{pending ? 'Finalizing…' : 'Finalize and download'}</button>
        </div>
      </Dialog>}
    </section>
  );
}
