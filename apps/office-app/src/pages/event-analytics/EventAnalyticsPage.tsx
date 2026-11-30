import { useMemo, useState } from 'react';
import { getAnalyticsTrends, getEventAnalytics, getRevenueReport } from '../../api/analytics-api';
import { FunnelChart, RankedBarChart } from '../../components/charts/AnalyticsCharts';
import { ArrowLeftIcon } from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAnalyticsReport } from '../../hooks/useAnalyticsReport';
import { Link } from '../../router/router';
import { analyticsRange, formatCount, formatDateTime, titleCase } from '../../utils/analytics-format';
import { AnalyticsFilters } from '../analytics/AnalyticsFilters';
import { AnalyticsPanel, PanelEmpty } from '../analytics/AnalyticsPanel';
import { ForecastBullet, ForecastLegend, ForecastMethod } from '../analytics/ForecastList';
import { KpiGrid } from '../analytics/KpiGrid';
import { LiveTotals } from '../analytics/LiveTotals';
import { RevenueSection } from '../analytics/RevenueSection';
import { TrendSection } from '../analytics/TrendSection';

export function EventAnalyticsPage({ eventId }: { eventId: string }) {
  const [days, setDays] = useState(28);
  const query = useMemo(() => analyticsRange(days), [days]);
  const queryKey = JSON.stringify(query);
  const report = useAnalyticsReport('event', (token) => getEventAnalytics(eventId, query, token), [eventId, queryKey]);
  const trends = useAnalyticsReport('trends', (token) => getAnalyticsTrends({ ...query, eventId }, token), [eventId, queryKey]);
  const revenue = useAnalyticsReport('revenue', (token) => getRevenueReport({ ...query, eventId }, token), [eventId, queryKey]);

  if (report.error?.status === 404 || report.error?.status === 400) {
    return (
      <div className="page">
        <EmptyState
          title="This event is not available"
          actions={
            <Link to="/analytics" className="button button--primary">
              Back to analytics
            </Link>
          }
        >
          <p>It may have been deleted, or you do not have access to it.</p>
        </EmptyState>
      </div>
    );
  }

  if (report.error && !report.data) {
    return (
      <div className="page">
        <ErrorState title="We could not load event analytics" message={report.error.message} onRetry={report.reload} />
      </div>
    );
  }

  const data = report.data;

  return (
    <div className="page page--wide analytics-page">
      <Link to={`/events/${eventId}`} className="back-link">
        <ArrowLeftIcon /> Back to event
      </Link>
      <header className="page__header">
        <div>
          <p className="eyebrow">Event analytics</p>
          <h1 className="display display--page">{data ? data.event.name : 'Loading…'}</h1>
          {data && (
            <p className="muted analytics-page__subtitle">
              {formatDateTime(data.event.startsAt)} · {titleCase(data.event.city)}
              {data.event.category ? ` · ${titleCase(data.event.category)}` : ''}
              {data.event.capacity ? ` · ${formatCount(data.event.capacity)} spots` : ' · Open guest list'}
            </p>
          )}
        </div>
        <Link to="/analytics" className="button button--ghost">
          All analytics
        </Link>
      </header>

      <AnalyticsFilters days={days} onDaysChange={setDays} window={data?.window} refreshedAt={data?.refreshedAt} />

      {!data ? (
        <div className="analytics-grid" aria-busy="true">
          <div className="kpi-grid">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="kpi-tile kpi-tile--loading skeleton" />
            ))}
          </div>
          <div className="analytics-panel analytics-panel--wide analytics-panel--loading skeleton" />
        </div>
      ) : (
        <div className={`analytics-grid ${report.isLoading ? 'is-refreshing' : ''}`}>
          <LiveTotals totals={data.currentTotals} capacity={data.event.capacity} />
          <KpiGrid current={data.current} previous={data.previous} weeks={trends.data?.weeks} />

          {revenue.data && <RevenueSection report={revenue.data} linkEvents={false} title="Ticket revenue for this event" />}
          {revenue.error && (
            <AnalyticsPanel title="Ticket revenue for this event" className="analytics-panel--wide">
              <PanelEmpty>
                {revenue.error.status === 403
                  ? 'Revenue needs the billing revenue permission.'
                  : `Revenue is unavailable right now: ${revenue.error.message}`}
              </PanelEmpty>
            </AnalyticsPanel>
          )}

          <AnalyticsPanel
            title="Reservation forecast"
            description="Where final reservations are likely to land, based on recent pace and comparable past events."
            className="analytics-panel--wide"
          >
            <ForecastLegend />
            <ForecastBullet forecast={data.forecast} />
            <ForecastMethod forecast={data.forecast} />
          </AnalyticsPanel>

          {trends.data ? (
            <TrendSection weeks={trends.data.weeks} title="Weekly activity for this event" />
          ) : (
            <div className="analytics-panel analytics-panel--wide analytics-panel--loading skeleton" />
          )}

          <AnalyticsPanel title="Conversion funnel" description="Browsing sessions that saw this event, opened it, then reserved a spot.">
            {!data.current.funnel?.impressedSessions ? (
              <PanelEmpty>No browsing sessions saw this event in this range yet.</PanelEmpty>
            ) : (
              <FunnelChart
                stages={[
                  { key: 'impressed', label: 'Saw the event card', value: data.current.funnel.impressedSessions },
                  { key: 'viewed', label: 'Opened the event', value: data.current.funnel.viewedSessions },
                  { key: 'confirmed', label: 'Reserved a spot', value: data.current.funnel.confirmedSessions },
                ]}
              />
            )}
          </AnalyticsPanel>

          <AnalyticsPanel title="Searches that found this event" description="Smart-search phrases that matched this event at least twice.">
            {data.topInterests.length === 0 ? (
              <PanelEmpty>No repeated search phrases matched this event in this range.</PanelEmpty>
            ) : (
              <RankedBarChart
                rows={data.topInterests.slice(0, 8).map((interest) => ({ key: interest.term, label: interest.term, value: interest.searches }))}
                valueLabel="Searches"
                colorIndex={1}
                labelWidth={210}
              />
            )}
          </AnalyticsPanel>
        </div>
      )}
    </div>
  );
}
