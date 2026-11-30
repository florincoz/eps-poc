import type { DemandBreakdownRowInterface } from '../../api/interfaces/demand-breakdown-row.interface';
import { chartSeries } from '../../components/charts/chart-theme';
import { Link } from '../../router/router';
import { formatCount, formatRate, titleCase } from '../../utils/analytics-format';

export function BreakdownTable({
  rows,
  nameHeading,
  describeRow,
  linkFor,
  leadingColumn,
}: {
  rows: DemandBreakdownRowInterface[];
  nameHeading: string;
  describeRow: (row: DemandBreakdownRowInterface) => string;
  linkFor?: (row: DemandBreakdownRowInterface) => string | null;
  leadingColumn?: { heading: string; value: (row: DemandBreakdownRowInterface) => string };
}) {
  const sorted = [...rows].sort((left, right) => right.volume.rsvps - left.volume.rsvps || right.volume.detailViews - left.volume.detailViews);
  const maxReservations = Math.max(...sorted.map((row) => row.volume.rsvps), 1);
  return (
    <div className="data-table-wrap">
      <table className="data-table data-table--breakdown">
        <thead>
          <tr>
            <th scope="col">{nameHeading}</th>
            {leadingColumn && <th scope="col">{leadingColumn.heading}</th>}
            <th scope="col">Impressions</th>
            <th scope="col">Detail views</th>
            <th scope="col">Reservations</th>
            <th scope="col">Likes</th>
            <th scope="col" title="Detail views per impression">
              View rate
            </th>
            <th scope="col" title="Reservations per detail view">
              Conversion
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, index) => {
            const label = describeRow(row);
            const href = linkFor?.(row);
            return (
              <tr key={`${label}-${index}`}>
                <th scope="row">{href ? <Link to={href}>{label}</Link> : label}</th>
                {leadingColumn && <td>{leadingColumn.value(row)}</td>}
                <td>{formatCount(row.volume.impressions)}</td>
                <td>{formatCount(row.volume.detailViews)}</td>
                <td>
                  <span className="inline-bar">
                    <span
                      className="inline-bar__fill"
                      style={{ width: `${(row.volume.rsvps / maxReservations) * 100}%`, background: chartSeries[0] }}
                    />
                    <span className="inline-bar__value">{formatCount(row.volume.rsvps)}</span>
                  </span>
                </td>
                <td>{formatCount(row.volume.likes)}</td>
                <td>{formatRate(row.rates.viewsPerImpression)}</td>
                <td>{formatRate(row.rates.rsvpsPerDetailView)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function describeLocation(row: DemandBreakdownRowInterface): string {
  return row.venue ? `${titleCase(row.venue)} · ${titleCase(row.city)}` : titleCase(row.city ?? row.category);
}
