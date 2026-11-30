import { useState } from 'react';
import type { WeeklyTrendInterface } from '../../api/interfaces/weekly-trend.interface';
import { WeeklyTrendChart } from '../../components/charts/AnalyticsCharts';
import { formatCount, formatShortDate, metricLabels, type TrendMetric } from '../../utils/analytics-format';
import { AnalyticsPanel, PanelEmpty } from './AnalyticsPanel';

const trendMetrics: TrendMetric[] = ['impressions', 'clicks', 'detailViews', 'rsvps', 'likes', 'searches'];

function weekValue(period: WeeklyTrendInterface['current'], metric: TrendMetric): number {
  return metric === 'searches' ? period.searches : period.volume[metric];
}

export function TrendSection({ weeks, title = 'Weekly activity' }: { weeks: WeeklyTrendInterface[]; title?: string }) {
  const [metric, setMetric] = useState<TrendMetric>('detailViews');
  const [isShowingTable, setIsShowingTable] = useState(false);
  const points = weeks.map((week) => ({
    label: formatShortDate(week.week),
    current: weekValue(week.current, metric),
    previous: weekValue(week.previous, metric),
  }));
  const hasActivity = points.some((point) => point.current > 0 || point.previous > 0);

  return (
    <AnalyticsPanel
      title={title}
      description="Each week compares the selected days with the same weekdays of the week before."
      className="analytics-panel--wide"
      actions={
        <button type="button" className="button button--quiet button--small" onClick={() => setIsShowingTable((value) => !value)}>
          {isShowingTable ? 'Show chart' : 'Show table'}
        </button>
      }
    >
      <div className="metric-chips" role="tablist" aria-label="Metric">
        {trendMetrics.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={metric === option}
            className={`metric-chip ${metric === option ? 'is-active' : ''}`}
            onClick={() => setMetric(option)}
          >
            {metricLabels[option]}
          </button>
        ))}
      </div>
      {!hasActivity ? (
        <PanelEmpty>No {metricLabels[metric].toLowerCase()} recorded in this range yet.</PanelEmpty>
      ) : isShowingTable ? (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">{metricLabels[metric]}</th>
              <th scope="col">Week before</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.label}>
                <td>{point.label}</td>
                <td>{formatCount(point.current)}</td>
                <td className="muted">{formatCount(point.previous)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <WeeklyTrendChart points={points} metricLabel={metricLabels[metric]} />
      )}
    </AnalyticsPanel>
  );
}
