import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MissionControlSampleInterface } from '../../../../../libs/common/src/mission-control';
import { chartInk, chartSurface } from '../../components/charts/chart-theme';
import { compactCount, count, simulationTime } from './mission-control-format';

const chartMargin = { top: 8, right: 12, bottom: 0, left: 3 };
const tooltipStyle = { background: chartSurface, border: '1px solid var(--border-strong)', borderRadius: 10 };
const formatTooltipTime = (second: unknown) => `Simulated time ${simulationTime(Number(second))}`;

export function MissionControlTraffic({ history, openingLotterySeconds }: {
  history: MissionControlSampleInterface[];
  openingLotterySeconds?: number;
}) {
  return (
    <section className="mc-panel mc-traffic" aria-label="Traffic and queue history">
      <header className="mc-panel__heading">
        <div>
          <h2>Traffic and queue</h2>
          <p>Edge counts incoming traffic, including bots. The checkout API tracks admissions, payment authorizations, and issued orders.</p>
          {openingLotterySeconds !== undefined && (
            <p>The first {openingLotterySeconds} simulated seconds share one random draw. Later groups are shuffled and join behind the existing line.</p>
          )}
        </div>
      </header>
      {history.length === 1 ? <div className="mc-traffic__empty">Traffic will appear when the launch starts.</div> : (
        <>
          <div className="mc-traffic__series" role="group" aria-label="Requests per second">
            <header className="mc-traffic__heading">
              <h3>Requests per second</h3>
              <ul className="mc-legend" aria-label="Request sources">
                <li data-series="edge">Edge requests</li>
                <li data-series="api">Checkout API requests</li>
              </ul>
            </header>
            <div className="mc-traffic__chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} syncId="mission-control-traffic" syncMethod="value" margin={chartMargin}>
                  <CartesianGrid vertical={false} stroke={chartInk.grid} />
                  <XAxis dataKey="second" type="number" domain={['dataMin', 'dataMax']} hide />
                  <YAxis width={43} allowDecimals={false} tickFormatter={compactCount}
                    axisLine={false} tickLine={false} stroke={chartInk.muted} />
                  <Tooltip labelFormatter={formatTooltipTime} formatter={(value, name) => [`${count(Number(value))} req/s`, name]}
                    contentStyle={tooltipStyle} />
                  <Line dataKey="edgeRps" name="Edge requests" stroke="#54d9ed" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line dataKey="apiRps" name="Checkout API requests" stroke="#6de5ac" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mc-traffic__series" role="group" aria-label="Visitors in the waiting room">
            <header className="mc-traffic__heading"><h3>Visitors in the waiting room</h3></header>
            <div className="mc-traffic__chart mc-traffic__chart--queue">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history} syncId="mission-control-traffic" syncMethod="value" margin={chartMargin}>
                  <CartesianGrid vertical={false} stroke={chartInk.grid} />
                  <XAxis dataKey="second" type="number" domain={['dataMin', 'dataMax']} allowDecimals={false}
                    minTickGap={24} tickFormatter={simulationTime} tickLine={false} stroke={chartInk.muted} />
                  <YAxis width={43} allowDecimals={false} tickFormatter={compactCount}
                    axisLine={false} tickLine={false} stroke={chartInk.muted} />
                  <Tooltip labelFormatter={formatTooltipTime} formatter={(value) => `${count(Number(value))} visitors`}
                    contentStyle={tooltipStyle} />
                  <Area dataKey="queue" name="Waiting room" type="monotone" stroke="#ad9aff" fill="#ad9aff"
                    fillOpacity={0.14} strokeWidth={2} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="mc-traffic__axis-caption">Simulated time (mm:ss)</p>
          </div>
        </>
      )}
    </section>
  );
}
