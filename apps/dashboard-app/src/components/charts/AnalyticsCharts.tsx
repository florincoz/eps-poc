import { useId } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCount, formatRate } from '../../utils/analytics-format';
import { CheckIcon, CloseIcon, WarningIcon } from '../Icons';
import { chartInk, chartSeries, chartSurface, statusColors } from './chart-theme';

const axisTick = { fill: chartInk.muted, fontSize: 12 };

function truncate(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export function ChartTooltipCard({
  title,
  rows,
}: {
  title?: string;
  rows: { label: string; value: string; color?: string; dashed?: boolean }[];
}) {
  return (
    <div className="chart-tooltip">
      {title && <p className="chart-tooltip__title">{title}</p>}
      {rows.map((row) => (
        <div key={row.label} className="chart-tooltip__row">
          {row.color && (
            <span
              className={`chart-tooltip__swatch ${row.dashed ? 'is-dashed' : ''}`}
              style={{ background: row.dashed ? 'transparent' : row.color, borderColor: row.color }}
            />
          )}
          <span className="chart-tooltip__label">{row.label}</span>
          <strong className="chart-tooltip__value">{row.value}</strong>
        </div>
      ))}
    </div>
  );
}

export function ChartLegend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="chart-legend">
      {items.map((item) => (
        <span key={item.label} className="chart-legend__item">
          <span
            className={`chart-legend__swatch ${item.dashed ? 'is-dashed' : ''}`}
            style={{ background: item.dashed ? 'transparent' : item.color, borderColor: item.color }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function WeeklyTrendChart({
  points,
  metricLabel,
  formatValue = formatCount,
}: {
  points: { label: string; current: number; previous: number }[];
  metricLabel: string;
  formatValue?: (value: number) => string;
}) {
  const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const comparisonLabel = 'Same days, week before';
  return (
    <figure className="chart">
      <div className="chart__plot" style={{ height: 270 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartSeries[0]} stopOpacity={0.34} />
                <stop offset="100%" stopColor={chartSeries[0]} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={chartInk.grid} />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: chartInk.baseline }} tick={axisTick} dy={6} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={axisTick}
              width={52}
              allowDecimals={false}
              tickFormatter={(value: number) => formatValue(value)}
            />
            <Tooltip
              cursor={{ stroke: chartInk.baseline, strokeWidth: 1 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltipCard
                    title={`Week of ${label}`}
                    rows={[
                      { label: metricLabel, value: formatValue(Number(payload[0]?.payload.current ?? 0)), color: chartSeries[0] },
                      {
                        label: comparisonLabel,
                        value: formatValue(Number(payload[0]?.payload.previous ?? 0)),
                        color: chartInk.ghost,
                        dashed: true,
                      },
                    ]}
                  />
                ) : null
              }
            />
            <Line
              type="monotone"
              dataKey="previous"
              stroke={chartInk.ghost}
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
              activeDot={{ r: 4, fill: chartInk.ghost, stroke: chartSurface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="current"
              stroke={chartSeries[0]}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={{ r: 4, fill: chartSeries[0], stroke: chartSurface, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: chartSeries[0], stroke: chartSurface, strokeWidth: 2 }}
              animationDuration={700}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ChartLegend
        items={[
          { label: `${metricLabel}, selected week`, color: chartSeries[0] },
          { label: comparisonLabel, color: chartInk.ghost, dashed: true },
        ]}
      />
    </figure>
  );
}

export function RankedBarChart({
  rows,
  valueLabel,
  formatValue = formatCount,
  colorIndex = 0,
  labelWidth = 176,
}: {
  rows: { key: string; label: string; value: number; detail?: string }[];
  valueLabel: string;
  formatValue?: (value: number) => string;
  colorIndex?: number;
  labelWidth?: number;
}) {
  const height = Math.max(rows.length * 36 + 8, 72);
  const color = chartSeries[colorIndex % chartSeries.length];
  const valueLabelWidth = Math.max(...rows.map((row) => formatValue(row.value).length), 3) * 7.2 + 14;
  return (
    <div className="chart__plot" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: valueLabelWidth, bottom: 4, left: 0 }} barCategoryGap={10}>
          <XAxis type="number" hide domain={[0, 'dataMax']} />
          <YAxis
            type="category"
            dataKey="label"
            width={labelWidth}
            tickLine={false}
            axisLine={false}
            tick={{ fill: chartInk.secondary, fontSize: 12.5 }}
            tickFormatter={(value: string) => truncate(value, Math.floor(labelWidth / 7.4))}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof rows)[number] | undefined;
              return active && row ? (
                <ChartTooltipCard
                  title={row.label}
                  rows={[
                    { label: valueLabel, value: formatValue(row.value), color },
                    ...(row.detail ? [{ label: 'Detail', value: row.detail }] : []),
                  ]}
                />
              ) : null;
            }}
          />
          <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} barSize={14} animationDuration={600}>
            <LabelList
              dataKey="value"
              position="right"
              fill={chartInk.primary}
              fontSize={12}
              formatter={(value) => formatValue(Number(value))}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FunnelChart({
  stages,
}: {
  stages: { key: string; label: string; value: number }[];
}) {
  return (
    <div className="funnel">
      <RankedBarChart rows={stages} valueLabel="Browsing sessions" labelWidth={170} />
      <ol className="funnel__steps">
        {stages.slice(1).map((stage, index) => {
          const previous = stages[index];
          return (
            <li key={stage.key}>
              <span className="funnel__arrow" aria-hidden="true">
                ↓
              </span>
              <span className="funnel__copy">
                {previous.label} → {stage.label.toLowerCase()}
              </span>
              <strong>{formatRate(previous.value ? stage.value / previous.value : null)}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function SearchQualityBar({
  searches,
  noResults,
  fewResults,
}: {
  searches: number;
  noResults: number;
  fewResults: number;
}) {
  const goodResults = Math.max(searches - noResults - fewResults, 0);
  const segments = [
    { key: 'goodResults', label: '4 or more results', value: goodResults, color: statusColors.good, icon: <CheckIcon /> },
    { key: 'fewResults', label: '1–3 results', value: fewResults, color: statusColors.warning, icon: <WarningIcon /> },
    { key: 'noResults', label: 'No results', value: noResults, color: statusColors.critical, icon: <CloseIcon /> },
  ];
  const data = [Object.fromEntries([['name', 'Searches'], ...segments.map((segment) => [segment.key, segment.value])])];
  return (
    <div className="quality-bar">
      <div className="chart__plot" style={{ height: 40 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <XAxis type="number" hide domain={[0, Math.max(searches, 1)]} />
            <YAxis type="category" dataKey="name" hide />
            <Tooltip
              cursor={false}
              content={({ active }) =>
                active ? (
                  <ChartTooltipCard
                    title={`${formatCount(searches)} searches`}
                    rows={segments.map((segment) => ({
                      label: segment.label,
                      value: `${formatCount(segment.value)} · ${formatRate(searches ? segment.value / searches : null)}`,
                      color: segment.color,
                    }))}
                  />
                ) : null
              }
            />
            {segments.map((segment, index) => (
              <Bar
                key={segment.key}
                dataKey={segment.key}
                stackId="quality"
                fill={segment.color}
                stroke={chartSurface}
                strokeWidth={2}
                barSize={28}
                radius={index === 0 ? [4, 0, 0, 4] : index === segments.length - 1 ? [0, 4, 4, 0] : 0}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="quality-bar__legend">
        {segments.map((segment) => (
          <li key={segment.key}>
            <span className="quality-bar__icon" style={{ color: segment.color }}>
              {segment.icon}
            </span>
            <span>{segment.label}</span>
            <strong>{formatCount(segment.value)}</strong>
            <span className="muted">{formatRate(searches ? segment.value / searches : null)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sparkline({
  values,
  labels,
  metricLabel,
  colorIndex = 0,
}: {
  values: number[];
  labels: string[];
  metricLabel: string;
  colorIndex?: number;
}) {
  const color = chartSeries[colorIndex % chartSeries.length];
  const data = values.map((value, index) => ({ value, label: labels[index] }));
  return (
    <div className="sparkline">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
          <Tooltip
            cursor={{ stroke: chartInk.baseline, strokeWidth: 1 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as { value: number; label: string } | undefined;
              return active && point ? (
                <ChartTooltipCard title={point.label} rows={[{ label: metricLabel, value: formatCount(point.value), color }]} />
              ) : null;
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: color, stroke: chartSurface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DemandOutlookChart({
  weeklySearches,
  estimate,
}: {
  weeklySearches: number[];
  estimate: { lower: number; estimated: number; upper: number };
}) {
  const [latest, previous, earlier, oldest] = weeklySearches;
  const data = [
    { label: '4 weeks ago', actual: oldest },
    { label: '3 weeks ago', actual: earlier },
    { label: '2 weeks ago', actual: previous },
    { label: 'Last week', actual: latest, projected: latest },
    { label: 'Next 7 days', projected: estimate.estimated },
  ];
  return (
    <div className="chart__plot" style={{ height: 120 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 12 }}>
          <CartesianGrid vertical={false} stroke={chartInk.grid} />
          <XAxis dataKey="label" hide />
          <YAxis hide domain={[0, 'dataMax']} />
          <Tooltip
            cursor={{ stroke: chartInk.baseline, strokeWidth: 1 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as { label: string; actual?: number; projected?: number } | undefined;
              if (!active || !point) return null;
              const isEstimate = point.actual === undefined;
              return (
                <ChartTooltipCard
                  title={point.label}
                  rows={
                    isEstimate
                      ? [
                          { label: 'Estimated searches', value: formatCount(estimate.estimated), color: chartSeries[1], dashed: true },
                          { label: 'Likely range', value: `${formatCount(estimate.lower)}–${formatCount(estimate.upper)}` },
                        ]
                      : [{ label: 'Searches', value: formatCount(point.actual ?? 0), color: chartSeries[1] }]
                  }
                />
              );
            }}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke={chartSeries[1]}
            strokeWidth={2}
            dot={{ r: 4, fill: chartSeries[1], stroke: chartSurface, strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="projected"
            stroke={chartSeries[1]}
            strokeWidth={2}
            strokeDasharray="5 5"
            dot={{ r: 4, fill: chartSurface, stroke: chartSeries[1], strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
