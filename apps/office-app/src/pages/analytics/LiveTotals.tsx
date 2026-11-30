import type { CurrentTotalsInterface } from '../../api/interfaces/current-totals.interface';
import { formatCount } from '../../utils/analytics-format';

export function LiveTotals({ totals, capacity }: { totals: CurrentTotalsInterface; capacity?: number | null }) {
  return (
    <div className="live-totals" aria-label="Live totals">
      <span className="live-totals__badge">
        <span className="live-totals__dot" aria-hidden="true" /> Live now
      </span>
      <span>
        <strong>{formatCount(totals.rsvps)}</strong>
        {capacity ? ` of ${formatCount(capacity)}` : ''} reserved
      </span>
      <span>
        <strong>{formatCount(totals.likes)}</strong> likes
      </span>
      <span>
        <strong>{formatCount(totals.declines)}</strong> can’t go
      </span>
      {capacity === undefined && (
        <span>
          <strong>{formatCount(totals.events)}</strong> events in scope
        </span>
      )}
    </div>
  );
}
