import type { LowResultSearchInterface } from '../../api/interfaces/low-result-search.interface';
import type { MerchantActivityInterface } from '../../api/interfaces/merchant-activity.interface';
import type { SearchSummaryInterface } from '../../api/interfaces/search-summary.interface';
import type { SupplyGapInterface } from '../../api/interfaces/supply-gap.interface';
import { RankedBarChart, SearchQualityBar } from '../../components/charts/AnalyticsCharts';
import { formatCount, formatRate, formatShortDate, titleCase } from '../../utils/analytics-format';
import { AnalyticsPanel, PanelEmpty } from './AnalyticsPanel';

export function OrganizerSection({ merchants }: { merchants: MerchantActivityInterface[] }) {
  const sorted = [...merchants].sort((left, right) => right.volume.rsvps - left.volume.rsvps);
  return (
    <AnalyticsPanel title="Organizers" description="Activity attributed to each organizer’s events in this range." className="analytics-panel--wide">
      {sorted.length === 0 ? (
        <PanelEmpty>No organizer activity in this range.</PanelEmpty>
      ) : (
        <div className="analytics-split">
          <RankedBarChart
            rows={sorted.slice(0, 8).map((merchant) => ({
              key: merchant.merchantId ?? 'unowned',
              label: merchant.merchantName ?? 'Unassigned events',
              value: merchant.volume.rsvps,
              detail: `${formatCount(merchant.volume.detailViews)} detail views`,
            }))}
            valueLabel="Reservations"
          />
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Organizer</th>
                  <th scope="col">Matched searches</th>
                  <th scope="col">Impressions</th>
                  <th scope="col">Detail views</th>
                  <th scope="col">Reservations</th>
                  <th scope="col">Conversion</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((merchant) => (
                  <tr key={merchant.merchantId ?? 'unowned'}>
                    <th scope="row">{merchant.merchantName ?? 'Unassigned events'}</th>
                    <td>{formatCount(merchant.matchedSearches)}</td>
                    <td>{formatCount(merchant.volume.impressions)}</td>
                    <td>{formatCount(merchant.volume.detailViews)}</td>
                    <td>{formatCount(merchant.volume.rsvps)}</td>
                    <td>{formatRate(merchant.rates.rsvpsPerDetailView)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AnalyticsPanel>
  );
}

export function SearchHealthSection({
  search,
  lowResults,
}: {
  search: SearchSummaryInterface;
  lowResults: LowResultSearchInterface[];
}) {
  return (
    <AnalyticsPanel
      title="Search health"
      description="How many smart searches found enough events, and which phrases come up short."
      className="analytics-panel--wide"
    >
      <SearchQualityBar searches={search.searches} noResults={search.noResults ?? 0} fewResults={search.fewResults ?? 0} />
      <h3 className="analytics-subheading">Searches with few or no results</h3>
      {lowResults.length === 0 ? (
        <PanelEmpty>No phrase came up short at least twice in this range.</PanelEmpty>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Search phrase</th>
                <th scope="col">City</th>
                <th scope="col">Category</th>
                <th scope="col">Searches</th>
                <th scope="col">No results</th>
                <th scope="col">1–3 results</th>
              </tr>
            </thead>
            <tbody>
              {lowResults.map((row) => (
                <tr key={`${row.term}-${row.city}-${row.category}`}>
                  <th scope="row">“{row.term}”</th>
                  <td>{row.city ? titleCase(row.city) : '—'}</td>
                  <td>{row.category ? titleCase(row.category) : '—'}</td>
                  <td>{formatCount(row.searches)}</td>
                  <td>{formatCount(row.noResults)}</td>
                  <td>{formatCount(row.fewResults)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AnalyticsPanel>
  );
}

export function SupplyGapSection({
  gaps,
  window,
}: {
  gaps: SupplyGapInterface[];
  window: { from: string; to: string };
}) {
  return (
    <AnalyticsPanel
      title="Supply gaps"
      description={`City and category pairs where guests search a lot but few events are coming up (${formatShortDate(window.from)} – ${formatShortDate(window.to)}).`}
    >
      {gaps.length === 0 ? (
        <PanelEmpty>No supply gaps right now. Gaps need at least five searches with few upcoming events to match.</PanelEmpty>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">City</th>
                <th scope="col">Category</th>
                <th scope="col">Searches</th>
                <th scope="col">Upcoming events</th>
                <th scope="col">Searches per event</th>
              </tr>
            </thead>
            <tbody>
              {gaps.map((gap) => (
                <tr key={`${gap.city}-${gap.category}`}>
                  <th scope="row">{titleCase(gap.city)}</th>
                  <td>{titleCase(gap.category)}</td>
                  <td>{formatCount(gap.searches)}</td>
                  <td>{gap.upcomingEvents === 0 ? <span className="gap-badge">None</span> : formatCount(gap.upcomingEvents)}</td>
                  <td>{gap.searchesPerEvent === null ? '—' : gap.searchesPerEvent.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AnalyticsPanel>
  );
}
