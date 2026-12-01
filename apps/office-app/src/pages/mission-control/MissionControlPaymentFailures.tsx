import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MissionControlSnapshotInterface } from '../../../../../libs/common/src/mission-control';
import { chartInk, chartSurface } from '../../components/charts/chart-theme';
import { compactCount, count, simulationTime } from './mission-control-format';

const providers = [
  { name: 'Processor A', dataKey: 'primaryPaymentFailures', stroke: '#ffc078', dash: undefined },
  { name: 'Processor B', dataKey: 'backupPaymentFailures', stroke: '#ad9aff', dash: '6 4' },
] as const;

export function MissionControlPaymentFailures({ history, metrics }: Pick<MissionControlSnapshotInterface, 'history' | 'metrics'>) {
  return (
    <section className="mc-panel" aria-label="Payment failures by processor">
      <header className="mc-panel__heading">
        <div>
          <h2>Payment failures by processor</h2>
          <p>Each line adds up one processor’s confirmed declines since the run started.</p>
        </div>
        <ul className="mc-payment-legend" aria-label="Total confirmed declines">
          {providers.map(({ name, dataKey, stroke, dash }) => (
            <li key={dataKey}>
              <span className="mc-payment-legend__key" aria-hidden="true"
                style={{ color: stroke, borderTopStyle: dash ? 'dashed' : 'solid' }} />
              {name} <strong>{count(metrics[dataKey])}</strong>
            </li>
          ))}
        </ul>
      </header>
      {history.length < 2 ? (
        <p className="mc-traffic__empty">Payment history will appear when the launch starts.</p>
      ) : (
        <>
          <div className="mc-payment-chart" role="group" aria-label="Cumulative declines by processor">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: 3 }}>
                <CartesianGrid vertical={false} stroke={chartInk.grid} />
                <XAxis dataKey="second" type="number" domain={['dataMin', 'dataMax']} allowDecimals={false}
                  minTickGap={24} tickFormatter={simulationTime} tickLine={false} stroke={chartInk.muted} />
                <YAxis width={43} domain={[0, (max: number) => Math.max(1, max)]} allowDecimals={false}
                  tickFormatter={compactCount} axisLine={false} tickLine={false} stroke={chartInk.muted} />
                <Tooltip labelFormatter={(value) => `Simulated time ${simulationTime(Number(value))}`}
                  formatter={(value, name) => {
                    const declines = Number(value);
                    return [`${count(declines)} confirmed decline${declines === 1 ? '' : 's'}`, name];
                  }}
                  contentStyle={{ background: chartSurface, border: '1px solid var(--border-strong)', borderRadius: 10 }} />
                {providers.map(({ name, dataKey, stroke, dash }) => (
                  <Line key={dataKey} dataKey={dataKey} name={name} type="stepAfter" stroke={stroke} strokeDasharray={dash}
                    strokeWidth={2} dot={false} isAnimationActive={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mc-traffic__axis-caption">Simulated time (mm:ss)</p>
        </>
      )}
    </section>
  );
}
