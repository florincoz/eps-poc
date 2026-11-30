import { useEffect, useState } from 'react';
import { describeError } from '../../api/api-client';
import type { EventPlanningSuggestionsInterface } from '../../api/interfaces/event-planning-suggestions.interface';
import { getEventPlanningSuggestions } from '../../api/merchant-api';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { formatCount, titleCase } from '../../utils/analytics-format';

function evidenceLabel(figures: Record<string, number>): string {
  if (figures.recentSearches !== undefined) {
    return `${formatCount(figures.recentSearches)} searches in 28 days · ${formatCount(figures.upcomingEvents)} events in the next 7 days`;
  }
  if (figures.searches !== undefined) {
    return `${formatCount(figures.searches)} searches recorded`;
  }
  return `${formatCount(figures.rsvps)} reservations across ${formatCount(figures.events)} events`;
}

export function EventPlanningSuggestions() {
  const { session, handleProtectedError } = useMerchantSession();
  const accessToken = session?.accessToken;
  const [suggestions, setSuggestions] = useState<EventPlanningSuggestionsInterface | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      return;
    }
    const controller = new AbortController();
    getEventPlanningSuggestions(accessToken, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setSuggestions(result);
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted && !handleProtectedError(failure)) {
          setError(describeError(failure));
        }
      });
    return () => controller.abort();
  }, [accessToken, attempt, handleProtectedError]);

  return (
    <section className="form-card event-planning__suggestions" aria-labelledby="event-planning-title">
      <div>
        <h2 className="panel-title" id="event-planning-title">Planning suggestions</h2>
        <p className="field__hint">{suggestions?.source === 'ai' ? 'AI suggestions' : 'Suggestions'} based on platform-wide guest activity.</p>
      </div>
      {error && (
        <div className="event-planning__error">
          <p className="field__hint" role="status">{error}</p>
          <button type="button" className="button button--quiet" onClick={() => {
            setError(null);
            setAttempt((current) => current + 1);
          }}>Try again</button>
        </div>
      )}
      {!error && !suggestions && <p className="field__hint" role="status">Loading platform trends…</p>}
      {suggestions && (suggestions.actionCards.length ? (
        <ul className="event-planning__list">
          {suggestions.actionCards.map(({ id, recommendation, figures, target }) => (
            <li key={id}>
              <strong>{[target.category, target.city].filter(Boolean).map(titleCase).join(' · ')}</strong>
              <p>{recommendation}</p>
              <span className="field__hint">{evidenceLabel(figures)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="field__hint">More guest activity is needed before suggestions are available.</p>)}
    </section>
  );
}
