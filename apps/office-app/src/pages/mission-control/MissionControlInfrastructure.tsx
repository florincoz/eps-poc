import type { ReactNode } from 'react';
import type { MissionControlSnapshotInterface } from '../../../../../libs/common/src/mission-control';
import { ArrowUpRightIcon, GridIcon, InboxIcon, LayersIcon, ShieldIcon, TicketIcon } from '../../components/Icons';
import { count } from './mission-control-format';

function FlowNode({
  label, health, rate, icon, tone = 'healthy',
}: {
  label: string;
  health: string;
  rate: string;
  icon: ReactNode;
  tone?: 'healthy' | 'warning' | 'offline' | 'standby';
}) {
  return (
    <div className="mc-node">
      <span className="mc-node__icon">{icon}</span>
      <div>
        <h3>{label}</h3>
        <p>{rate}</p>
      </div>
      <span className="mc-node__health" data-tone={tone}>{health}</span>
    </div>
  );
}

export function MissionControlInfrastructure({ snapshot }: { snapshot: MissionControlSnapshotInterface }) {
  const { metrics, flow, incidents, inventoryCapacity } = snapshot;
  const active = snapshot.status === 'running';
  const outage = Boolean(incidents.outage);
  const mitigating = Boolean(incidents.bots || incidents.spike);
  const soldOut = metrics.sold === inventoryCapacity;
  const reconciling = metrics.uncertainPayments > 0;
  const drawingOpeningPositions = metrics.queue > 0 && snapshot.elapsedSeconds < snapshot.openingLotterySeconds;
  const waitingRoomHealth = drawingOpeningPositions ? 'Opening lottery' : metrics.queue ? 'Queuing' : 'Clear';
  return (
    <section className="mc-panel mc-infra" aria-label="Live simulated infrastructure">
      <header className="mc-panel__heading">
        <div>
          <h2>Infrastructure flow</h2>
          <p>Service health and traffic at the current simulation tick.</p>
        </div>
      </header>
      <div className="mc-flow" data-live={active}>
        <div className="mc-flow__primary">
          <FlowNode label="CDN / WAF" icon={<ShieldIcon />} health={mitigating ? 'Mitigating' : 'Healthy'}
            tone={mitigating ? 'warning' : 'healthy'} rate={`${count(metrics.edgeRps)} requests/s`} />
          <span className="mc-flow__arrow" aria-hidden="true">→</span>
          <FlowNode label="Waiting room" icon={<InboxIcon />} health={waitingRoomHealth}
            tone={metrics.queue ? 'warning' : 'healthy'} rate={`${count(flow.queued)} joined/s · ${count(flow.admitted)} admitted/s`} />
          <span className="mc-flow__arrow" aria-hidden="true">→</span>
          <FlowNode label="Checkout API" icon={<GridIcon />} health="Healthy" rate={`${count(metrics.apiRps)} requests/s`} />
        </div>
        <div className="mc-flow__branch">
          <span className="mc-flow__from">API <span aria-hidden="true">↳</span></span>
          <FlowNode label="Inventory" icon={<TicketIcon />} health={soldOut ? 'Sold out' : 'Healthy'}
            tone={soldOut ? 'standby' : 'healthy'} rate={`${count(flow.reserved)} holds/s`} />
          <span className="mc-flow__arrow" aria-hidden="true">→</span>
          <FlowNode label="Database" icon={<LayersIcon />} health="Healthy" rate={`${count(flow.databaseWrites)} writes/s`} />
        </div>
        <div className="mc-flow__branch">
          <span className="mc-flow__from">API <span aria-hidden="true">↳</span></span>
          <FlowNode label="Order processing" icon={<LayersIcon />} health={reconciling ? 'Reconciling' : 'Healthy'}
            tone={reconciling ? 'warning' : 'healthy'} rate={`${count(flow.orders)} issued orders/s`} />
          <span className="mc-flow__arrow" aria-label="Payment requests and outcome webhooks">↔</span>
          <div className="mc-flow__providers">
            <FlowNode label="Processor A" icon={<ArrowUpRightIcon />} health={outage ? 'Offline' : 'Primary'}
              tone={outage ? 'offline' : 'healthy'} rate={`${count(flow.primaryPayments)} authorizations/s`} />
            <FlowNode label="Processor B" icon={<ArrowUpRightIcon />} health={outage ? 'Serving' : 'Standby'}
              tone={outage ? 'healthy' : 'standby'} rate={`${count(flow.backupPayments)} authorizations/s`} />
          </div>
        </div>
      </div>
    </section>
  );
}
