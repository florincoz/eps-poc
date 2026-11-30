import { useEffect, useMemo, useState } from 'react';
import { getAnalyticsInsights, getAnalyticsOverview, getAnalyticsTrends, getRevenueReport } from '../../api/analytics-api';
import { getPaymentProviderAnalytics } from '../../api/payment-providers-api';
import type { DemandBreakdownRowInterface } from '../../api/interfaces/demand-breakdown-row.interface';
import { FunnelChart, RankedBarChart } from '../../components/charts/AnalyticsCharts';
import { ShieldIcon } from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAnalyticsReport } from '../../hooks/useAnalyticsReport';
import { analyticsRange, formatCount, formatShortDate, titleCase } from '../../utils/analytics-format';
import { AnalyticsFilters } from './AnalyticsFilters';
import { AnalyticsPanel, PanelEmpty } from './AnalyticsPanel';
import { BreakdownTable, describeLocation } from './BreakdownTable';
import { ForecastList } from './ForecastList';
import { ActionCards, DemandOutlook, InterestGroups } from './InsightSections';
import { KpiGrid } from './KpiGrid';
import { LiveTotals } from './LiveTotals';
import { OrganizerSection, SearchHealthSection, SupplyGapSection } from './OfficeSections';
import { PaymentProviderSection } from './PaymentProviderSection';
import { RevenueSection } from './RevenueSection';
import { TrendSection } from './TrendSection';

function rankedRows(rows: DemandBreakdownRowInterface[], label: (row: DemandBreakdownRowInterface) => string) {
  return [...rows]
    .sort((left, right) => right.volume.rsvps - left.volume.rsvps || right.volume.detailViews - left.volume.detailViews)
    .slice(0, 8)
    .map((row, index) => ({
      key: `${label(row)}-${index}`,
      label: label(row),
      value: row.volume.rsvps,
      detail: `${formatCount(row.volume.detailViews)} detail views`,
    }));
}

function PanelSkeleton({ wide = false }: { wide?: boolean }) {
  return <div className={`analytics-panel analytics-panel--loading skeleton ${wide ? 'analytics-panel--wide' : ''}`} />;
}

export function AnalyticsPage() {
  const [days, setDays] = useState(28);
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const query = useMemo(
    () => ({ ...analyticsRange(days), city: city || undefined, category: category || undefined }),
    [days, city, category],
  );
  const queryKey = JSON.stringify(query);
  const overview = useAnalyticsReport('overview', (token) => getAnalyticsOverview(query, token), [queryKey]);
  const trends = useAnalyticsReport('trends', (token) => getAnalyticsTrends(query, token), [queryKey]);
  const insights = useAnalyticsReport('insights', (token) => getAnalyticsInsights(query, token), [queryKey]);
  const revenue = useAnalyticsReport('revenue', (token) => getRevenueReport(query, token), [queryKey]);
  const paymentProviders = useAnalyticsReport('payment providers', getPaymentProviderAnalytics, []);

  useEffect(() => {
    if (overview.data && !city && !category) {
      setCityOptions(overview.data.demand.byCity.map((row) => row.city).filter((value): value is string => Boolean(value)));
      setCategoryOptions(
        overview.data.demand.byCategory.map((row) => row.category).filter((value): value is string => Boolean(value)),
      );
    }
  }, [overview.data, city, category]);

  if (overview.error?.status === 403) {
    return (
      <div className="page">
        <EmptyState icon={<ShieldIcon />} title="Analytics is not part of your role">
          <p>Ask an administrator for the analytics permission to see platform performance.</p>
        </EmptyState>
      </div>
    );
  }

  if (overview.error && !overview.data) {
    return (
      <div className="page">
        <ErrorState title="We could not load analytics" message={overview.error.message} onRetry={overview.reload} />
      </div>
    );
  }

  const report = overview.data;
  const isOffice = Boolean(report?.office);

  return (
    <div className="page page--wide analytics-page">
      <header className="page__header">
        <div>
          <p className="eyebrow">Analytics</p>
          <h1 className="display display--page">
            {isOffice ? (
              <>
                Platform <em>performance</em>
              </>
            ) : (
              <>
                How your events <em>perform</em>
              </>
            )}
          </h1>
          {report && (
            <p className="muted analytics-page__subtitle">
              Tracking since {formatShortDate(report.trackingStartedAt)} · hourly snapshots · live totals update instantly
            </p>
          )}
        </div>
      </header>

      <AnalyticsFilters
        days={days}
        onDaysChange={setDays}
        cities={cityOptions}
        city={city}
        onCityChange={setCity}
        categories={categoryOptions}
        category={category}
        onCategoryChange={setCategory}
        window={report?.window}
        refreshedAt={report?.refreshedAt}
      />

      {!report ? (
        <div className="analytics-grid" aria-busy="true">
          <div className="kpi-grid">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="kpi-tile kpi-tile--loading skeleton" />
            ))}
          </div>
          {revenue.data ? <RevenueSection report={revenue.data} /> : <PanelSkeleton wide />}
          <PanelSkeleton />
          <PanelSkeleton />
        </div>
      ) : (
        <div className={`analytics-grid ${overview.isLoading ? 'is-refreshing' : ''}`}>
          <LiveTotals totals={report.currentTotals} />
          <KpiGrid current={report.current} previous={report.previous} weeks={trends.data?.weeks} searches={report.search.searches} />

          {revenue.data ? (
            <RevenueSection report={revenue.data} />
          ) : revenue.error ? (
            <AnalyticsPanel title="Ticket revenue" className="analytics-panel--wide">
              <PanelEmpty>
                {revenue.error.status === 403
                  ? 'Revenue needs the billing revenue permission. Ask an administrator for access.'
                  : `Revenue is unavailable right now: ${revenue.error.message}`}
              </PanelEmpty>
            </AnalyticsPanel>
          ) : (
            <PanelSkeleton wide />
          )}

          <PaymentProviderSection report={paymentProviders.data} error={paymentProviders.error?.message} reload={paymentProviders.reload} />
          {trends.data ? <TrendSection weeks={trends.data.weeks} /> : <PanelSkeleton wide />}

          <AnalyticsPanel
            title="Conversion funnel"
            description="Browsing sessions that saw an event card, then opened the event, then reserved a spot."
          >
            {!report.current.funnel?.impressedSessions ? (
              <PanelEmpty>No browsing sessions with an impression in this range yet.</PanelEmpty>
            ) : (
              <FunnelChart
                stages={[
                  { key: 'impressed', label: 'Saw an event card', value: report.current.funnel.impressedSessions },
                  { key: 'viewed', label: 'Opened the event', value: report.current.funnel.viewedSessions },
                  { key: 'confirmed', label: 'Reserved a spot', value: report.current.funnel.confirmedSessions },
                ]}
              />
            )}
          </AnalyticsPanel>

          <AnalyticsPanel
            title="What guests search for"
            description={isOffice ? 'Most frequent smart-search phrases.' : 'Smart-search phrases that matched your events.'}
          >
            {report.search.topInterests.length === 0 ? (
              <PanelEmpty>Phrases appear here once they have been searched at least twice.</PanelEmpty>
            ) : (
              <RankedBarChart
                rows={report.search.topInterests.slice(0, 8).map((interest) => ({
                  key: interest.term,
                  label: interest.term,
                  value: interest.searches,
                }))}
                valueLabel="Searches"
                colorIndex={1}
                labelWidth={210}
              />
            )}
          </AnalyticsPanel>

          {report.office && <OrganizerSection merchants={report.office.byMerchant} />}

          <AnalyticsPanel
            title="Events"
            description="Ranked by reservations in this range. Open an event for its own funnel and forecast."
            className="analytics-panel--wide"
          >
            {report.demand.byEvent.length === 0 ? (
              <PanelEmpty>No event activity in this range yet.</PanelEmpty>
            ) : (
              <div className="analytics-split">
                <RankedBarChart rows={rankedRows(report.demand.byEvent, (row) => row.name ?? 'Untitled event')} valueLabel="Reservations" />
                <BreakdownTable
                  rows={report.demand.byEvent}
                  nameHeading="Event"
                  describeRow={(row) => row.name ?? 'Untitled event'}
                  linkFor={(row) => (row.eventId ? `/events/${row.eventId}/analytics` : null)}
                />
              </div>
            )}
          </AnalyticsPanel>

          <AnalyticsPanel title="Cities" description="Reservations by event city.">
            {report.demand.byCity.length === 0 ? (
              <PanelEmpty>No city activity yet.</PanelEmpty>
            ) : (
              <RankedBarChart rows={rankedRows(report.demand.byCity, (row) => titleCase(row.city))} valueLabel="Reservations" colorIndex={2} labelWidth={130} />
            )}
          </AnalyticsPanel>

          <AnalyticsPanel title="Categories" description="Reservations by event category.">
            {report.demand.byCategory.length === 0 ? (
              <PanelEmpty>Add categories to events to compare them here.</PanelEmpty>
            ) : (
              <RankedBarChart rows={rankedRows(report.demand.byCategory, (row) => titleCase(row.category))} valueLabel="Reservations" colorIndex={4} labelWidth={130} />
            )}
          </AnalyticsPanel>

          <AnalyticsPanel title="Venues" description="Where reservations happen." className="analytics-panel--wide">
            {report.demand.byVenue.length === 0 ? (
              <PanelEmpty>No venue activity yet.</PanelEmpty>
            ) : (
              <BreakdownTable rows={report.demand.byVenue} nameHeading="Venue" describeRow={describeLocation} />
            )}
          </AnalyticsPanel>

          {report.office && <SearchHealthSection search={report.search} lowResults={report.office.lowResultSearches} />}

          <div className="analytics-section-heading">
            <p className="eyebrow">Insights</p>
            <h2 className="display display--section-small">
              What to do <em>next</em>
            </h2>
          </div>

          {!insights.data ? (
            insights.error ? (
              <div className="analytics-panel analytics-panel--wide">
                <ErrorState title="Insights are unavailable" message={insights.error.message} onRetry={insights.reload} />
              </div>
            ) : (
              <>
                <PanelSkeleton wide />
                <PanelSkeleton wide />
              </>
            )
          ) : (
            <>
              <AnalyticsPanel title="Recommended actions" className="analytics-panel--wide">
                <ActionCards cards={insights.data.actionCards} source={insights.data.source} />
              </AnalyticsPanel>
              <AnalyticsPanel
                title="Reservation forecasts"
                description="Expected final reservations for upcoming events, from recent pace and comparable past events."
                className="analytics-panel--wide"
              >
                {insights.data.forecasts.length === 0 ? (
                  <PanelEmpty>No upcoming published events to forecast.</PanelEmpty>
                ) : (
                  <ForecastList forecasts={insights.data.forecasts} />
                )}
              </AnalyticsPanel>
              <AnalyticsPanel
                title="Search demand outlook"
                description="Searches over the last four weeks and the estimate for the next seven days."
                className="analytics-panel--wide"
              >
                <DemandOutlook {...insights.data.demandOutlook} />
              </AnalyticsPanel>
              <AnalyticsPanel title="Search themes" description="Related phrases grouped together.">
                <InterestGroups groups={insights.data.interestGroups} />
              </AnalyticsPanel>
              {insights.data.office && (
                <SupplyGapSection gaps={insights.data.office.supplyGaps} window={insights.data.office.supplyWindow} />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
