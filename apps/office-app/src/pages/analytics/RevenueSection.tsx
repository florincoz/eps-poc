import { useState } from 'react';
import type { RevenueCurrencyTotalsInterface } from '../../api/interfaces/revenue-currency-totals.interface';
import type { RevenueReportInterface } from '../../api/interfaces/revenue-report.interface';
import { RankedBarChart } from '../../components/charts/AnalyticsCharts';
import { Link } from '../../router/router';
import { formatCount, formatRate } from '../../utils/analytics-format';
import { formatMajorMoney, formatMoney, minorToMajor } from '../../utils/money-format';
import { AnalyticsPanel, PanelEmpty } from './AnalyticsPanel';

function RevenueTiles({ totals, isOffice }: { totals: RevenueCurrencyTotalsInterface; isOffice: boolean }) {
  const { currency } = totals;
  const refundRate = totals.paidTickets ? totals.refundedTickets / totals.paidTickets : null;
  const isNegative = Number(totals.netTicketRevenueMinor) < 0;
  return (
    <div className="revenue-tiles">
      <article className="revenue-tile revenue-tile--hero">
        <p className="kpi-tile__label">Net ticket revenue</p>
        <p className={`revenue-tile__value ${isNegative ? 'is-negative' : ''}`}>{formatMoney(totals.netTicketRevenueMinor, currency)}</p>
        <p className="revenue-tile__hint">Sales minus refunds in this range</p>
      </article>
      <article className="revenue-tile">
        <p className="kpi-tile__label">Gross sales</p>
        <p className="revenue-tile__value">{formatMoney(totals.grossTicketRevenueMinor, currency)}</p>
        <p className="revenue-tile__hint">{formatCount(totals.paidTickets)} tickets paid</p>
      </article>
      <article className="revenue-tile">
        <p className="kpi-tile__label">Refunds</p>
        <p className="revenue-tile__value">{formatMoney(totals.refundedTicketRevenueMinor, currency)}</p>
        <p className="revenue-tile__hint">
          {formatCount(totals.refundedTickets)} tickets · {formatRate(refundRate)} of paid
        </p>
      </article>
      <article className="revenue-tile">
        <p className="kpi-tile__label">Tickets sold</p>
        <p className="revenue-tile__value">{formatCount(totals.netPaidTickets)}</p>
        <p className="revenue-tile__hint">Paid minus refunded</p>
      </article>
      <article className="revenue-tile">
        <p className="kpi-tile__label">{isOffice ? 'Office fee revenue' : 'Platform fees'}</p>
        <p className="revenue-tile__value">{formatMoney(totals.netOfficeFeeRevenueMinor, currency)}</p>
        <p className="revenue-tile__hint">
          {formatMoney(totals.officeFeesAccruedMinor, currency)} accrued · {formatMoney(totals.officeFeesReversedMinor, currency)} reversed
        </p>
      </article>
    </div>
  );
}

export function RevenueSection({
  report,
  linkEvents = true,
  title = 'Ticket revenue',
}: {
  report: RevenueReportInterface;
  linkEvents?: boolean;
  title?: string;
}) {
  const currencies = report.totals.map((totals) => totals.currency);
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const currency = selectedCurrency && currencies.includes(selectedCurrency) ? selectedCurrency : currencies[0];
  const totals = report.totals.find((row) => row.currency === currency);
  const isOffice = Boolean(report.byOrganizer);
  const events = report.byEvent
    .filter((row) => row.currency === currency)
    .sort((left, right) => Number(right.netTicketRevenueMinor) - Number(left.netTicketRevenueMinor));
  const organizers = (report.byOrganizer ?? [])
    .filter((row) => row.currency === currency)
    .sort((left, right) => Number(right.netTicketRevenueMinor) - Number(left.netTicketRevenueMinor));
  const formatChartValue = (value: number) => formatMajorMoney(value, currency ?? 'RON');

  return (
    <AnalyticsPanel
      title={title}
      description="Sales count on their payment date and refunds on their refund date, so a range can show a negative net. Each currency is reported separately."
      className="analytics-panel--wide revenue-panel"
      actions={
        currencies.length > 1 ? (
          <div className="metric-chips" role="tablist" aria-label="Currency">
            {currencies.map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={option === currency}
                className={`metric-chip ${option === currency ? 'is-active' : ''}`}
                onClick={() => setSelectedCurrency(option)}
              >
                {option}
              </button>
            ))}
          </div>
        ) : undefined
      }
    >
      {!totals || !currency ? (
        <PanelEmpty>No ticket payments or refunds were recorded in this range.</PanelEmpty>
      ) : (
        <>
          <RevenueTiles totals={totals} isOffice={isOffice} />
          {(events.length > 1 || organizers.length > 0) && (
            <div className="analytics-split analytics-split--even">
              {events.length > 1 && (
                <div>
                  <h3 className="analytics-subheading">Net revenue by event</h3>
                  <RankedBarChart
                    rows={events.slice(0, 8).map((row) => ({
                      key: row.eventId,
                      label: row.eventName,
                      value: minorToMajor(row.netTicketRevenueMinor, currency),
                      detail: `${formatCount(row.netPaidTickets)} tickets sold`,
                    }))}
                    valueLabel="Net ticket revenue"
                    formatValue={formatChartValue}
                    colorIndex={2}
                  />
                </div>
              )}
              {organizers.length > 0 && (
                <div>
                  <h3 className="analytics-subheading">Net revenue by organizer</h3>
                  <RankedBarChart
                    rows={organizers.map((row) => ({
                      key: row.merchantId,
                      label: row.organizerName,
                      value: minorToMajor(row.netTicketRevenueMinor, currency),
                      detail: `${formatMoney(row.netOfficeFeeRevenueMinor, currency)} office fees`,
                    }))}
                    valueLabel="Net ticket revenue"
                    formatValue={formatChartValue}
                    colorIndex={3}
                  />
                </div>
              )}
            </div>
          )}
          {events.length > 1 && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Tickets paid</th>
                    <th scope="col">Refunded</th>
                    <th scope="col">Gross sales</th>
                    <th scope="col">Refunds</th>
                    <th scope="col">Net revenue</th>
                    <th scope="col">{isOffice ? 'Office fees' : 'Platform fees'}</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((row) => (
                    <tr key={row.eventId}>
                      <th scope="row">{linkEvents ? <Link to={`/events/${row.eventId}/analytics`}>{row.eventName}</Link> : row.eventName}</th>
                      <td>{formatCount(row.paidTickets)}</td>
                      <td>{formatCount(row.refundedTickets)}</td>
                      <td>{formatMoney(row.grossTicketRevenueMinor, currency)}</td>
                      <td>{formatMoney(row.refundedTicketRevenueMinor, currency)}</td>
                      <td>
                        <strong>{formatMoney(row.netTicketRevenueMinor, currency)}</strong>
                      </td>
                      <td>{formatMoney(row.netOfficeFeeRevenueMinor, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </AnalyticsPanel>
  );
}
