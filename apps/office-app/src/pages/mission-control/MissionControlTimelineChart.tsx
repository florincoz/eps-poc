import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MissionControlSampleInterface } from '../../../../../libs/common/src/mission-control';
import { chartInk } from '../../components/charts/chart-theme';
import { compactCount, count, simulationTime } from './mission-control-format';

export type TimelineSeries = {
  key: Exclude<keyof MissionControlSampleInterface, 'second'>;
  label: string;
  color: string;
  dashed?: boolean;
  area?: boolean;
};

const chartMargin = { top: 8, right: 24, bottom: 0, left: 3 };

export function MissionControlTimelineChart({
  title, description, series, history, sample, ceiling, previewTime, selectTime,
}: {
  title: string;
  description?: string;
  series: TimelineSeries[];
  history: MissionControlSampleInterface[];
  sample: MissionControlSampleInterface;
  ceiling?: number;
  previewTime?: (second: number | undefined) => void;
  selectTime?: (second: number) => void;
}) {
  return (
    <div className="mc-timeline-chart" role="group" aria-label={title}>
      <header className="mc-timeline-chart__heading">
        <div>
          <h3>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        <dl className="mc-timeline-chart__values">
          {series.map(({ key, label, color, dashed }) => (
            <div key={key}>
              <dt><span aria-hidden="true" style={{ color, borderTopStyle: dashed ? 'dashed' : 'solid' }} />{label}</dt>
              <dd>{count(sample[key])}</dd>
            </div>
          ))}
        </dl>
      </header>
      {history.length > 1 && (
        <div className="mc-timeline-chart__plot">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={history} margin={chartMargin} accessibilityLayer={false}
              onMouseMove={({ activeLabel }) => previewTime?.(activeLabel === undefined ? undefined : Number(activeLabel))}
              onMouseLeave={() => previewTime?.(undefined)}
              onClick={({ activeLabel }) => {
                if (activeLabel !== undefined) selectTime?.(Number(activeLabel));
              }}>
              <CartesianGrid vertical={false} stroke={chartInk.grid} />
              <XAxis dataKey="second" type="number" domain={['dataMin', 'dataMax']} allowDecimals={false}
                minTickGap={30} tickFormatter={simulationTime} tickLine={false} stroke={chartInk.muted} />
              <YAxis width={46} domain={[0, ceiling ?? 'auto']} allowDecimals={false}
                tickFormatter={compactCount} axisLine={false} tickLine={false} stroke={chartInk.muted} />
              <Tooltip active={false} cursor={false} />
              <ReferenceLine x={sample.second} stroke={chartInk.muted} strokeDasharray="4 4" />
              {series.map(({ key, label, color, dashed, area }) => area ? (
                <Area key={key} dataKey={key} name={label} stroke={color} fill={color} fillOpacity={0.14}
                  strokeWidth={2} dot={false} isAnimationActive={false} />
              ) : (
                <Line key={key} dataKey={key} name={label} stroke={color} strokeWidth={2} strokeDasharray={dashed ? '6 4' : undefined}
                  dot={false} isAnimationActive={false} />
              ))}
              {series.map(({ key, color }) => (
                <ReferenceDot key={key} x={sample.second} y={sample[key]} r={3} fill={color} stroke={color} />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
