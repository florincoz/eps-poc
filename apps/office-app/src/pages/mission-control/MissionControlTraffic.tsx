import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MissionControlSampleInterface } from '../../../../../libs/common/src/mission-control';
import { chartInk, chartSurface } from '../../components/charts/chart-theme';
import { compactCount, count, simulationTime } from './mission-control-format';

const chartMargin = { top: 8, right: 24, bottom: 0, left: 3 };
const tooltipStyle = { background: chartSurface, border: '1px solid var(--border-strong)', borderRadius: 10 };
const formatTooltipTime = (second: unknown) => `Simulated time ${simulationTime(Number(second))}`;

export function MissionControlTraffic({ history }: { history: MissionControlSampleInterface[] }) {
  return (
    <section className="mc-panel" aria-label="Request rates">
      <header className="mc-panel__heading">
        <div>
          <h2>Requests per second</h2>
          <p>Edge counts incoming traffic, including bots. The checkout API tracks admissions, payment authorizations, and issued orders.</p>
        </div>
        <ul className="mc-legend" aria-label="Request sources">
          <li data-series="edge">Edge requests</li>
          <li data-series="api">Checkout API requests</li>
        </ul>
      </header>
      {history.length === 1 ? <div className="mc-traffic__empty">Traffic will appear when the launch starts.</div> : (
        <>
          <div className="mc-traffic__chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={chartMargin}>
                <CartesianGrid vertical={false} stroke={chartInk.grid} />
                <XAxis dataKey="second" type="number" domain={['dataMin', 'dataMax']} allowDecimals={false}
                  minTickGap={30} tickFormatter={simulationTime} tickLine={false} stroke={chartInk.muted} />
                <YAxis width={46} allowDecimals={false} tickFormatter={compactCount}
                  axisLine={false} tickLine={false} stroke={chartInk.muted} />
                <Tooltip labelFormatter={formatTooltipTime} formatter={(value, name) => [`${count(Number(value))} req/s`, name]}
                  contentStyle={tooltipStyle} />
                <Line dataKey="edgeRps" name="Edge requests" stroke="#54d9ed" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line dataKey="apiRps" name="Checkout API requests" stroke="#6de5ac" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mc-traffic__axis-caption">Simulated time (mm:ss)</p>
        </>
      )}
    </section>
  );
}
