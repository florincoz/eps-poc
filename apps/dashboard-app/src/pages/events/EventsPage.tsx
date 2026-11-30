import { platformName } from '../../brand';
import { useEffect, useMemo, useState } from 'react';
import { describeError } from '../../api/api-client';
import type { EventStatus, MerchantEventInterface } from '../../api/interfaces/merchant-event.interface';
import { listMerchantEvents } from '../../api/merchant-api';
import { CoverThumb, StatusBadge } from '../../components/EventVisuals';
import { ArrowRightIcon, CalendarIcon, PlusIcon, SparkleIcon } from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Link } from '../../router/router';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { describePlace, formatEventDate, isUpcoming } from '../../utils/event-format';

type StatusFilter = 'all' | EventStatus;

const filters: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Live' },
  { id: 'pending', label: 'In review' },
  { id: 'draft', label: 'Drafts' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function EventsPage() {
  const { session, handleProtectedError } = useMerchantSession();
  const [events, setEvents] = useState<MerchantEventInterface[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [attempt, setAttempt] = useState(0);
  const accessToken = session?.accessToken ?? '';

  useEffect(() => {
    let isCurrent = true;
    setError(null);
    listMerchantEvents(accessToken)
      .then((list) => isCurrent && setEvents(list))
      .catch((loadError: unknown) => {
        if (isCurrent && !handleProtectedError(loadError)) {
          setError(describeError(loadError));
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, attempt, handleProtectedError]);

  const counts = useMemo(() => {
    const list = events ?? [];
    return {
      all: list.length,
      published: list.filter((event) => event.status === 'published').length,
      pending: list.filter((event) => event.status === 'pending').length,
      draft: list.filter((event) => event.status === 'draft').length,
      cancelled: list.filter((event) => event.status === 'cancelled').length,
      upcoming: list.filter((event) => isUpcoming(event)).length,
    };
  }, [events]);

  const visibleEvents = (events ?? []).filter((event) => filter === 'all' || event.status === filter);

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">Your events</p>
          <h1 className="display display--page">
            Welcome back, <em>{session?.profile.displayName}</em>
          </h1>
        </div>
        <Link to="/events/new" className="button button--primary">
          <PlusIcon /> New event
        </Link>
      </header>

      <div className="stat-row stat-row--four">
        <div className="stat-card">
          <span className="stat-card__label">Live on {platformName}</span>
          <strong className="stat-card__value">{events ? counts.published : '—'}</strong>
          <span className="stat-card__hint">Visible to guests and search</span>
        </div>
        <div className="stat-card stat-card--warm">
          <span className="stat-card__label">Waiting for review</span>
          <strong className="stat-card__value">{events ? counts.pending : '—'}</strong>
          <span className="stat-card__hint">Office approves new edits</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Upcoming</span>
          <strong className="stat-card__value">{events ? counts.upcoming : '—'}</strong>
          <span className="stat-card__hint">Not yet ended</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Total events</span>
          <strong className="stat-card__value">{events ? counts.all : '—'}</strong>
          <span className="stat-card__hint">Across every status</span>
        </div>
      </div>

      <div className="filter-tabs" role="tablist" aria-label="Filter by status">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={`filter-tabs__item ${filter === item.id ? 'is-active' : ''}`}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
            <span className="filter-tabs__count">{events ? counts[item.id] : '·'}</span>
          </button>
        ))}
      </div>

      {error && <ErrorState title="We could not load your events" message={error} onRetry={() => setAttempt((count) => count + 1)} />}

      {!error && events === null && (
        <div className="event-table" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="event-row event-row--skeleton skeleton" />
          ))}
        </div>
      )}

      {!error && events?.length === 0 && (
        <EmptyState
          icon={<SparkleIcon />}
          title="Create your first event"
          actions={
            <Link to="/events/new" className="button button--primary">
              <PlusIcon /> New event
            </Link>
          }
        >
          <p>Add the details, then a few photos. Office reviews it, and guests can find it by describing what they want.</p>
        </EmptyState>
      )}

      {!error && events && events.length > 0 && visibleEvents.length === 0 && (
        <EmptyState icon={<CalendarIcon />} title="Nothing here yet">
          <p>No events have this status right now.</p>
        </EmptyState>
      )}

      {visibleEvents.length > 0 && (
        <div className="event-table">
          {visibleEvents.map((event) => (
            <Link key={event.id} to={`/events/${event.id}`} className={`event-row ${isUpcoming(event) ? '' : 'is-past'}`}>
              <CoverThumb image={event.coverImage} seed={event.id} className="event-row__cover" />
              <div className="event-row__main">
                <strong className="event-row__name">{event.name}</strong>
                <span className="event-row__meta">
                  {formatEventDate(event)} · {describePlace(event)}
                </span>
              </div>
              <span className="event-row__capacity">{event.capacity ? `${event.capacity} spots` : 'Open guest list'}</span>
              <StatusBadge status={event.status} />
              <ArrowRightIcon />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
