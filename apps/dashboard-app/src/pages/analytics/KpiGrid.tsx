import type { AnalyticsPeriodInterface } from '../../api/interfaces/analytics-period.interface';
import type { WeeklyTrendInterface } from '../../api/interfaces/weekly-trend.interface';
import { Sparkline } from '../../components/charts/AnalyticsCharts';
import {
  describeChange,
  formatCount,
  formatRate,
  formatShortDate,
  metricDescriptions,
  metricLabels,
  ratio,
  type TrendMetric,
} from '../../utils/analytics-format';

const lowerIsBetter = new Set<TrendMetric>(['declines', 'unlikes']);

function weeklyValues(weeks: WeeklyTrendInterface[], metric: TrendMetric): number[] {
  return weeks.map((week) => (metric === 'searches' ? week.current.searches : week.current.volume[metric]));
}

export function KpiTile({
  metric,
  value,
  previousValue,
  secondary,
  weeks,
  colorIndex,
}: {
  metric: TrendMetric;
  value: number;
  previousValue?: number;
  secondary?: { label: string; value: string };
  weeks?: WeeklyTrendInterface[];
  colorIndex: number;
}) {
  const change = previousValue === undefined ? null : describeChange(value, previousValue);
  const isGood =
    change && change.direction !== 'flat' && (change.direction === 'up') !== lowerIsBetter.has(metric);
  return (
    <article className="kpi-tile">
      <p className="kpi-tile__label" title={metricDescriptions[metric]}>
        {metricLabels[metric]}
      </p>
      <p className="kpi-tile__value">{formatCount(value)}</p>
      <div className="kpi-tile__meta">
        {change && (
          <span
            className={`kpi-tile__change ${change.direction === 'flat' ? '' : isGood ? 'is-good' : 'is-bad'}`}
            title="Compared with the previous period of the same length"
          >
            {change.direction === 'up' ? '▲' : change.direction === 'down' ? '▼' : '•'} {change.label}
          </span>
        )}
        {secondary && (
          <span className="kpi-tile__secondary">
            {secondary.label} <strong>{secondary.value}</strong>
          </span>
        )}
      </div>
      {weeks && weeks.length > 1 && (
        <Sparkline
          values={weeklyValues(weeks, metric)}
          labels={weeks.map((week) => `Week of ${formatShortDate(week.week)}`)}
          metricLabel={metricLabels[metric]}
          colorIndex={colorIndex}
        />
      )}
    </article>
  );
}

export function KpiGrid({
  current,
  previous,
  weeks,
  searches,
}: {
  current: AnalyticsPeriodInterface;
  previous: AnalyticsPeriodInterface;
  weeks?: WeeklyTrendInterface[];
  searches?: number;
}) {
  const now = current.volume;
  const before = previous.volume;
  return (
    <div className="kpi-grid">
      <KpiTile metric="impressions" value={now.impressions} previousValue={before.impressions} weeks={weeks} colorIndex={0} />
      <KpiTile
        metric="clicks"
        value={now.clicks}
        previousValue={before.clicks}
        secondary={{ label: 'Click rate', value: formatRate(ratio(now.clicks, now.impressions)) }}
        weeks={weeks}
        colorIndex={0}
      />
      <KpiTile
        metric="detailViews"
        value={now.detailViews}
        previousValue={before.detailViews}
        secondary={{ label: 'Per impression', value: formatRate(current.rates.viewsPerImpression) }}
        weeks={weeks}
        colorIndex={0}
      />
      <KpiTile
        metric="rsvps"
        value={now.rsvps}
        previousValue={before.rsvps}
        secondary={{ label: 'Per detail view', value: formatRate(current.rates.rsvpsPerDetailView) }}
        weeks={weeks}
        colorIndex={0}
      />
      <KpiTile
        metric="likes"
        value={now.likes}
        previousValue={before.likes}
        secondary={{ label: 'Removed', value: formatCount(now.unlikes) }}
        weeks={weeks}
        colorIndex={0}
      />
      <KpiTile metric="declines" value={now.declines} previousValue={before.declines} weeks={weeks} colorIndex={0} />
      {searches !== undefined && <KpiTile metric="searches" value={searches} weeks={weeks} colorIndex={0} />}
    </div>
  );
}
