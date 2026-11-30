import type { ReservationForecastInterface } from '../../api/interfaces/reservation-forecast.interface';
import { ChartLegend } from '../../components/charts/AnalyticsCharts';
import { chartInk, chartSeries, statusColors } from '../../components/charts/chart-theme';
import { CheckIcon, InfoIcon, WarningIcon } from '../../components/Icons';
import { Link } from '../../router/router';
import { formatCount, formatShortDate, titleCase } from '../../utils/analytics-format';

function CapacitySignal({ forecast }: { forecast: ReservationForecastInterface }) {
  if (forecast.status !== 'estimated') {
    return (
      <span className="signal-chip">
        <InfoIcon /> {forecast.status === 'not_upcoming' ? 'Not upcoming' : 'Learning'}
      </span>
    );
  }
  if (forecast.capacitySignal === 'likely_to_fill') {
    return (
      <span className="signal-chip" style={{ color: statusColors.good, borderColor: statusColors.good }}>
        <CheckIcon /> Likely to sell out
      </span>
    );
  }
  if (forecast.capacitySignal === 'likely_to_fall_short') {
    return (
      <span className="signal-chip" style={{ color: statusColors.serious, borderColor: statusColors.serious }}>
        <WarningIcon /> May fall short
      </span>
    );
  }
  return (
    <span className="signal-chip">
      <InfoIcon /> {forecast.capacity === null ? 'Open guest list' : 'Too close to call'}
    </span>
  );
}

export function ForecastBullet({ forecast }: { forecast: ReservationForecastInterface }) {
  const estimate = forecast.estimatedRsvps;
  const scale = Math.max(forecast.capacity ?? 0, estimate?.upper ?? 0, forecast.confirmedRsvps, 1) * (forecast.capacity ? 1 : 1.15);
  const percent = (value: number) => `${Math.min((value / scale) * 100, 100)}%`;
  return (
    <div className="bullet" role="img" aria-label={describeForecast(forecast)}>
      <div className="bullet__track">
        {estimate && (
          <span
            className="bullet__range"
            style={{ left: percent(estimate.lower), width: `calc(${percent(estimate.upper)} - ${percent(estimate.lower)})`, background: chartSeries[0] }}
          />
        )}
        <span className="bullet__confirmed" style={{ width: percent(forecast.confirmedRsvps), background: chartSeries[0] }} />
        {estimate && <span className="bullet__marker" style={{ left: percent(estimate.estimated), borderColor: chartInk.primary }} />}
        {forecast.capacity !== null && <span className="bullet__capacity" style={{ left: '100%' }} />}
      </div>
      <p className="bullet__caption">{describeForecast(forecast)}</p>
    </div>
  );
}

function describeForecast(forecast: ReservationForecastInterface): string {
  const capacity = forecast.capacity === null ? '' : ` of ${formatCount(forecast.capacity)}`;
  if (forecast.status === 'estimated' && forecast.estimatedRsvps) {
    const { lower, estimated, upper } = forecast.estimatedRsvps;
    return `${formatCount(forecast.confirmedRsvps)} reserved now · expected ${formatCount(estimated)} (${formatCount(lower)}–${formatCount(upper)})${capacity}`;
  }
  if (forecast.status === 'not_upcoming') {
    return `${formatCount(forecast.confirmedRsvps)} reserved${capacity} · the event has started or is not published`;
  }
  return `${formatCount(forecast.confirmedRsvps)} reserved${capacity} · needs more history (${forecast.comparableEvents ?? 0} comparable events, ${forecast.daysOfPace ?? 0} days observed)`;
}

export function ForecastLegend() {
  return (
    <ChartLegend
      items={[
        { label: 'Reserved now', color: chartSeries[0] },
        { label: 'Likely final range', color: `${chartSeries[0]}66` },
        { label: 'Expected final', color: chartInk.primary, dashed: true },
      ]}
    />
  );
}

export function ForecastList({ forecasts }: { forecasts: ReservationForecastInterface[] }) {
  return (
    <div className="forecast-list">
      <ForecastLegend />
      {forecasts.map((forecast) => (
        <div key={forecast.eventId} className="forecast-row">
          <div className="forecast-row__header">
            <Link to={`/events/${forecast.eventId}/analytics`} className="forecast-row__name">
              {forecast.name}
            </Link>
            <span className="forecast-row__meta">
              {formatShortDate(forecast.startsAt)} · {titleCase(forecast.city)}
            </span>
            <CapacitySignal forecast={forecast} />
          </div>
          <ForecastBullet forecast={forecast} />
        </div>
      ))}
    </div>
  );
}

export function ForecastMethod({ forecast }: { forecast: ReservationForecastInterface }) {
  if (forecast.status !== 'estimated' || !forecast.validation) {
    return (
      <p className="forecast-method">
        Forecasts need at least two days of reservation pace and five completed comparable events in the
        same city or category. This event has {forecast.comparableEvents ?? 0} comparable events and{' '}
        {forecast.daysOfPace ?? 0} days of pace so far.
      </p>
    );
  }
  return (
    <dl className="forecast-method forecast-method--grid">
      <div>
        <dt>Method</dt>
        <dd>{forecast.method === 'blended' ? 'Pace blended with comparable events' : 'Recent reservation pace'}</dd>
      </div>
      <div>
        <dt>Comparable events</dt>
        <dd>{forecast.comparableEvents}</dd>
      </div>
      <div>
        <dt>Back-tested cutoffs</dt>
        <dd>{forecast.validation.cutoffs}</dd>
      </div>
      <div>
        <dt>Average error</dt>
        <dd>
          ±{(forecast.method === 'blended' ? forecast.validation.blendedMeanAbsoluteError : forecast.validation.baselineMeanAbsoluteError).toFixed(1)} reservations
        </dd>
      </div>
    </dl>
  );
}
