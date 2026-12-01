import type { CSSProperties } from 'react';
import type { EventSummaryInterface } from '../api/interfaces/event-summary.interface';
import { Link } from '../router/router';
import { describeTiming, formatDateBadge, formatShortSchedule } from '../utils/event-dates';
import { describePlace, isOnlineOnly } from '../utils/event-location';
import { CoverImage } from './CoverImage';
import { ClockIcon, GlobeIcon, PinIcon } from './Icons';

export function EventCard({
  event,
  variant = 'default',
  index = 0,
}: {
  event: EventSummaryInterface;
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
        {isFeatured && <span className="event-card__rank">Top match</span>}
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
      </div>
    </Link>
  );
}
