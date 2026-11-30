import type { PaymentProviderAnalyticsInterface } from '../../api/interfaces/payment-provider-analytics.interface';
import { Link } from '../../router/router';
import { AnalyticsPanel, PanelEmpty } from './AnalyticsPanel';

const labels: Record<string, string> = {
  unavailable: 'Unavailable', rate_limited: 'Rate limited', timeout_before_charge: 'Timeout before charge',
  timeout_after_charge: 'Timeout after charge', opened: 'Circuit opened', probe_started: 'Recovery probe started',
  reopened: 'Circuit reopened', closed: 'Circuit closed',
};

export function PaymentProviderSection({ report, error, reload }: {
  report: PaymentProviderAnalyticsInterface | null | undefined;
  error?: string;
  reload: () => void;
}) {
  return (
    <AnalyticsPanel title="Payment providers" description="Platform-wide activity from the last 24 hours and the current circuit samples."
      className="analytics-panel--wide">
      <div className="payment-provider-actions">
        <Link to="/payment-providers" className="button button--quiet">Provider settings</Link>
        <button type="button" className="button button--quiet" onClick={reload}>Refresh provider status</button>
      </div>
      {!report ? <PanelEmpty>{error ?? 'Loading payment provider activity…'}</PanelEmpty> : (
        <>
          <p>{report.reroutes} checkouts tried a backup provider in the last 24 hours.</p>
          <div className="analytics-table-wrap">
            <table className="analytics-table">
              <thead><tr><th>Provider</th><th>Circuit</th><th>Attempts</th><th>Technical failures</th><th>Declines</th><th>Current sample</th></tr></thead>
              <tbody>{report.providers.map((provider) => {
                const sample = report.outcomes.find(({ code }) => code === provider.code);
                const rate = sample?.sampleOutcomes ? `${(sample.sampleFailures / sample.sampleOutcomes * 100).toFixed(1)}%` : '—';
                return (
                  <tr key={provider.code}>
                    <th scope="row">{provider.name}</th><td>{provider.enabled ? provider.circuit : 'Disabled'}</td>
                    <td>{sample?.outcomes ?? 0}</td><td>{sample?.failures ?? 0}</td><td>{sample?.declines ?? 0}</td>
                    <td>{rate} · {sample?.sampleOutcomes ?? 0}/{provider.minimumOutcomes} outcomes in {provider.failureWindowSeconds}s</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <p className="muted">A circuit opens above its failure threshold once it has enough outcomes. During the cooldown, traffic uses an available backup. One probe tests recovery after the cooldown. Declines stay separate from technical failures.</p>
          {report.failures.length > 0 && <ul>{report.failures.map((failure) => (
            <li key={`${failure.providerCode}:${failure.mode}`}>
              {report.providers.find(({ code }) => code === failure.providerCode)?.name} · {labels[failure.mode] ?? failure.mode} · {failure.count}
            </li>
          ))}</ul>}
          <h3>Recent circuit activity</h3>
          {report.circuitEvents.length === 0 ? <PanelEmpty>No circuit transitions in the last 24 hours.</PanelEmpty> : (
            <ul>{report.circuitEvents.map((event) => (
              <li key={event.id}>
                <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time> · {report.providers.find(({ code }) => code === event.providerCode)?.name}
                {' · '}{labels[event.action]}{event.attempts !== null && ` (${event.failures}/${event.attempts} technical failures)`}
              </li>
            ))}</ul>
          )}
        </>
      )}
    </AnalyticsPanel>
  );
}
