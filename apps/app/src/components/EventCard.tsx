import type { CSSProperties } from 'react';
import type { EventSummaryInterface } from '../api/interfaces/event-summary.interface';
import { Link } from '../router/router';
import { describeTiming, formatDateBadge, formatShortSchedule } from '../utils/event-dates';
import { describePlace, isOnlineOnly } from '../utils/event-location';
import { CoverImage } from './CoverImage';
import { ClockIcon, GlobeIcon, PinIcon, SparkleIcon } from './Icons';

export function MatchReason({ matchedTerms }: { matchedTerms: string[] }) {
  if (matchedTerms.length === 0) {
    return (
      <p className="match-reason match-reason--semantic">
        <SparkleIcon /> Matched by meaning
      </p>
    );
  }
  return (
    <p className="match-reason">
      <span className="match-reason__dot" aria-hidden="true" />
      Mentions
      {matchedTerms.slice(0, 3).map((term, index, visibleTerms) => (
        <span key={term}>
          <mark>{term}</mark>
          {index < visibleTerms.length - 1 && ','}
        </span>
      ))}
      {matchedTerms.length > 3 && <span>+{matchedTerms.length - 3}</span>}
    </p>
  );
}

export function EventCard({
  event,
  rank,
  matchedTerms,
  variant = 'default',
  index = 0,
}: {
  event: EventSummaryInterface;
  rank?: number;
  matchedTerms?: string[];
  variant?: 'default' | 'featured';
  index?: number;
}) {
  const badge = formatDateBadge(event);
  const timing = describeTiming(event);
  const isFeatured = variant === 'featured';

  return (
    <Link
      to={`/events/${event.id}`}
      className={`event-card ${isFeatured ? 'event-card--featured' : ''} ${timing === 'Ended' ? 'is-past' : ''}`}
      style={{ '--enter-delay': `${Math.min(index, 8) * 45}ms` } as CSSProperties}
    >
      <div className="event-card__media">
        <CoverImage image={event.coverImage} seed={event.id} name={event.name} />
        <div className="event-card__scrim" aria-hidden="true" />
        <div className="event-card__date" aria-hidden="true">
          <span>{badge.month}</span>
          <strong>{badge.day}</strong>
        </div>
        {rank !== undefined && (
          <span className="event-card__rank">
            {isFeatured ? 'Top match' : `#${String(rank).padStart(2, '0')}`}
          </span>
        )}
        <span className={`event-card__timing ${timing === 'Happening now' ? 'is-live' : ''}`}>{timing}</span>
      </div>
      <div className="event-card__body">
        <p className="event-card__meta">
          <ClockIcon /> {formatShortSchedule(event)}
        </p>
        <h3 className="event-card__title">{event.name}</h3>
        <p className="event-card__place">
          {isOnlineOnly(event) ? <GlobeIcon /> : <PinIcon />} {describePlace(event)}
        </p>
        {isFeatured && event.description && (
          <p className="event-card__excerpt">{event.description}</p>
        )}
        {matchedTerms && <MatchReason matchedTerms={matchedTerms} />}
      </div>
    </Link>
  );
}
