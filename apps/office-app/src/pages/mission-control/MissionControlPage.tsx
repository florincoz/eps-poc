import { useState } from 'react';
import type {
  MissionControlCommand, MissionControlIncident, MissionControlLogInterface, MissionControlSnapshotInterface,
} from '../../../../../libs/common/src/mission-control';
import { ChevronDownIcon, RefreshIcon, ShieldIcon, WarningIcon, ChartIcon } from '../../components/Icons';
import { ErrorState } from '../../components/StateViews';
import { MissionControlInfrastructure } from './MissionControlInfrastructure';
import { MissionControlLaunchTimeline } from './MissionControlLaunchTimeline';
import { MissionControlTraffic } from './MissionControlTraffic';
import { count, simulationTime } from './mission-control-format';
import { useMissionControl } from './useMissionControl';
import './mission-control.css';

const incidentControls = [
  { command: 'bots', label: 'Bot traffic', description: '900 bot requests/s for 40 seconds', Icon: ShieldIcon },
  { command: 'outage', label: 'Payment provider outage', description: 'Take Processor A offline for 45 seconds', Icon: WarningIcon },
  { command: 'spike', label: 'Traffic spike', description: '260 extra visitors/s for 45 seconds', Icon: ChartIcon },
] satisfies { command: MissionControlIncident; label: string; description: string; Icon: typeof ShieldIcon }[];

const statusLabels = { ready: 'Ready', running: 'Running', paused: 'Paused', completed: 'Completed' } as const;
const incidentHelp = {
  ready: 'Start the simulation to inject an incident.',
  running: 'All durations are simulated.',
  paused: 'Queued incidents start when you resume.',
  completed: 'Reset and start a new run to inject an incident.',
} as const;

function KeyMetrics({ snapshot }: { snapshot: MissionControlSnapshotInterface }) {
  const { metrics, inventoryCapacity, checkoutCapacity } = snapshot;
  const cards = [
    { title: 'Incoming users', value: metrics.arrivals, detail: 'Total visitors' },
    { title: 'Queue size', value: metrics.queue, detail: `Cap of ${count(snapshot.admissionRate)} admissions/s` },
    {
      title: 'Active checkouts', value: metrics.checkouts, unit: checkoutCapacity === undefined ? undefined : `/ ${count(checkoutCapacity)}`,
      detail: `${count(metrics.uncertainPayments)} payments reconciling`,
    },
    { title: 'Tickets available', value: metrics.available ?? inventoryCapacity - metrics.reserved - metrics.sold, detail: `${count(metrics.reserved)} tickets on hold` },
    { title: 'Tickets sold', value: metrics.sold, detail: `of ${count(inventoryCapacity)} tickets`, tone: 'good' },
    { title: 'Successful payments', value: metrics.paymentSuccesses, detail: `${count(metrics.sold)} tickets issued`, tone: 'good' },
    { title: 'Failed payments', value: metrics.paymentFailures, detail: 'Confirmed failures' },
    { title: 'Requests per second', value: metrics.edgeRps, detail: `${count(metrics.apiRps)} API requests/s` },
    { title: 'API latency p95', value: metrics.latencyP95Ms, unit: 'ms', detail: 'Modeled at current load' },
    { title: 'Oversold tickets', value: metrics.oversold, detail: 'Sales above capacity', tone: metrics.oversold ? 'bad' : 'good' },
  ];

  return (
    <dl className="mc-metrics" aria-label="Launch metrics">
      {cards.map(({ title, value, unit, detail, tone }) => (
        <div className="mc-metric" key={title}>
          <dt>{title}</dt>
          <dd className="mc-metric__value" data-tone={tone}>{count(value)}{unit && <small>{unit}</small>}</dd>
          <dd className="mc-metric__detail">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function EventLog({ events }: { events: MissionControlLogInterface[] }) {
  const [filter, setFilter] = useState<MissionControlLogInterface['level'] | 'all'>('all');
  const visibleEvents = events.filter((event) => filter === 'all' || event.level === filter);
  return (
    <section className="mc-panel mc-events" aria-label="Live event log">
      <header className="mc-panel__heading">
        <div>
          <h2>Event log</h2>
          <p>Incidents, recovery actions and system responses.</p>
        </div>
        <select aria-label="Filter event log" value={filter}
          onChange={(event) => setFilter(event.target.value as typeof filter)}>
          <option value="all">All events</option>
          <option value="incident">Incidents</option>
          <option value="recovery">Recovery</option>
          <option value="system">System</option>
        </select>
      </header>
      {visibleEvents.length ? (
        <ol className="mc-events__list">
          {visibleEvents.map((event) => (
            <li key={event.id}>
              <span className="mc-events__time">{simulationTime(event.second)}</span>
              <span className="mc-events__level" data-level={event.level}>{event.level}</span>
              <div><strong>{event.source}</strong><p>{event.message}</p></div>
            </li>
          ))}
        </ol>
      ) : <p className="mc-events__empty">No events match this filter.</p>}
    </section>
  );
}

export function MissionControlPage() {
  const { snapshot, connectionError, actionError, pending, send } = useMissionControl();
  const running = snapshot?.status === 'running';
  const canQueue = snapshot?.status === 'paused' && snapshot.queuedIncidents !== undefined;
  const canInject = running || canQueue;
  const launchAction: MissionControlCommand = running ? 'pause' : 'start';

  return (
    <div className="page mc-page">
      <header className="mc-hero">
        <div>
          <h1>EPS Mission Control Center</h1>
          <p>Festival ticket launch simulation</p>
          {snapshot && (
            <div className="mc-hero__actions">
              <button type="button" className="button button--primary" disabled={!!pending || snapshot.status === 'completed'}
                onClick={() => void send(launchAction)}>
                {pending === launchAction ? 'Updating…' : running ? 'Pause simulation' : snapshot.status === 'paused' ? 'Resume simulation' : 'Start simulation'}
              </button>
              <button type="button" className="button button--ghost" disabled={!!pending || snapshot.status === 'ready'}
                onClick={() => void send('reset')}>
                <RefreshIcon /> Reset
              </button>
            </div>
          )}
        </div>
        {snapshot && (
          <div className="mc-clock">
            <div className="mc-clock__top">
              <span>Simulation clock · {snapshot.speed}×</span>
              <span className="mc-status" data-status={snapshot.status} role="status">{statusLabels[snapshot.status]}</span>
            </div>
            <div className="mc-clock__time">{simulationTime(snapshot.elapsedSeconds)}
              <span> / {simulationTime(snapshot.arrivalWindowSeconds)} arrivals</span>
            </div>
            <progress aria-label="Scheduled visitor arrivals" value={snapshot.baselineArrivals} max={snapshot.arrivalTarget} />
            <div className="mc-clock__progress">
              <span>{count(snapshot.baselineArrivals)} / {count(snapshot.arrivalTarget)} scheduled visitors</span>
              {snapshot.elapsedSeconds >= snapshot.arrivalWindowSeconds && running && <span>Draining queue</span>}
            </div>
          </div>
        )}
      </header>

      {!snapshot && (connectionError
        ? <ErrorState title="Mission Control unavailable" message={connectionError} />
        : <p className="mc-loading" role="status">Connecting to the simulation…</p>)}
      {snapshot && (
        <>
          {connectionError && <p className="mc-alert" role="alert">Live updates interrupted. {connectionError}</p>}
          {actionError && <p className="mc-alert" role="alert">{actionError}</p>}
          <KeyMetrics snapshot={snapshot} />
          <section className="mc-panel mc-incidents" aria-label="Incident controls">
            <header className="mc-panel__heading">
              <div>
                <h2>Inject an incident</h2>
                <p>{snapshot.status === 'paused' && !canQueue ? 'Resume the simulation to inject an incident.' : incidentHelp[snapshot.status]}</p>
              </div>
            </header>
            <div className="mc-incidents__controls">
              {incidentControls.map(({ command, label, description, Icon }) => {
                const endsAt = snapshot.incidents[command];
                const queued = snapshot.queuedIncidents?.includes(command);
                const secondsLeft = endsAt === undefined ? undefined : endsAt - snapshot.elapsedSeconds - 1;
                const actionLabel = queued ? 'Queued' : pending === command ? 'Sending…' : 'Inject';
                return (
                  <button type="button" key={command} className="mc-incident" data-active={queued || endsAt !== undefined}
                    disabled={!canInject || !!pending || queued || endsAt !== undefined} onClick={() => void send(command)}>
                    <span className="mc-incident__icon"><Icon /></span>
                    <span className="mc-incident__copy"><strong>{label}</strong><span>{description}</span></span>
                    <span className="mc-incident__action">
                      {secondsLeft === undefined ? actionLabel
                        : secondsLeft > 0 ? `${secondsLeft}s left` : 'Recovering…'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          <MissionControlLaunchTimeline key={snapshot.status === 'ready' ? 'ready' : 'active'} snapshot={snapshot} />
          <details className="mc-panel mc-engineering">
            <summary><span>Infrastructure and request rates</span><ChevronDownIcon /></summary>
            <div className="mc-engineering__content">
              <MissionControlInfrastructure snapshot={snapshot} />
              <MissionControlTraffic history={snapshot.history} />
            </div>
          </details>
          <div className="mc-columns">
            <EventLog events={snapshot.events} />
            <section className="mc-panel mc-protections" aria-label="Protection activity">
              <header className="mc-panel__heading"><div><h2>Protection activity</h2><p>Cumulative responses during this run.</p></div></header>
              <dl>
                <div><dt>Bot requests blocked</dt><dd>{count(snapshot.metrics.botsBlocked)}</dd></div>
                {snapshot.metrics.botsAdmitted !== undefined && (
                  <div><dt>Bot visitors admitted</dt><dd>{count(snapshot.metrics.botsAdmitted)}</dd></div>
                )}
                <div><dt>Requests rate limited</dt><dd>{count(snapshot.metrics.rateLimited)}</dd></div>
                <div><dt>Reservations expired</dt><dd>{count(snapshot.metrics.expiredReservations)}</dd></div>
                <div><dt>Payments reconciled</dt><dd>{count(snapshot.metrics.reconciledPayments)}</dd></div>
                <div><dt>Authorizations routed to backup</dt><dd>{count(snapshot.metrics.backupPayments)}</dd></div>
                <div><dt>Accepted payment outcomes</dt><dd>{count(snapshot.metrics.webhooksAccepted)}</dd></div>
                <div><dt>Duplicate webhook deliveries</dt><dd>{count(snapshot.metrics.duplicateWebhooks)}</dd></div>
              </dl>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
