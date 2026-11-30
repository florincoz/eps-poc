import { useEffect, useState } from 'react';
import { ApiError } from '../../api/api-client';
import type { EventStatus, ModeratedEventInterface } from '../../api/interfaces/moderated-event.interface';
import { approveEvent, listModeratedEvents } from '../../api/office-api';
import { CoverThumb, StatusBadge } from '../../components/EventVisuals';
import { ArrowRightIcon, CheckIcon, InboxIcon, ShieldIcon } from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Link, navigateTo, useLocationPath } from '../../router/router';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';
import { describePlace, formatEventDate } from '../../utils/event-format';
import { describeModerationError } from '../../utils/moderation-errors';

type StatusFilter = EventStatus | 'all' | 'quotes';

const filters: { id: StatusFilter; label: string }[] = [
  { id: 'pending', label: 'Pending review' },
  { id: 'published', label: 'Published' },
  { id: 'draft', label: 'Drafts' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'All events' },
  { id: 'quotes', label: '3D quote requests' },
];

function readFilter(location: string): StatusFilter {
  const requested = new URLSearchParams(location.split('?')[1] ?? '').get('status');
  return filters.some((filter) => filter.id === requested) ? (requested as StatusFilter) : 'pending';
}

export function QueuePage() {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const filter = readFilter(useLocationPath());
  const [events, setEvents] = useState<ModeratedEventInterface[] | null>(null);
  const [error, setError] = useState<{ message: string; isForbidden: boolean } | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setEvents(null);
    setError(null);
    listModeratedEvents(accessToken, filter === 'all' ? null : filter)
      .then((list) => isCurrent && setEvents(list))
      .catch((loadError: unknown) => {
        if (isCurrent && !handleProtectedError(loadError)) {
          setError({
            message: describeModerationError(loadError),
            isForbidden: loadError instanceof ApiError && loadError.status === 403,
          });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, filter, attempt, handleProtectedError]);

  async function approve(event: ModeratedEventInterface) {
    setApprovingId(event.id);
    try {
      await approveEvent(event.id, accessToken);
      showToast(`“${event.name}” is now live for guests.`);
      setEvents((current) =>
        filter === 'pending'
          ? (current ?? []).filter((item) => item.id !== event.id)
          : (current ?? []).map((item) => (item.id === event.id ? { ...item, status: 'published' } : item)),
      );
    } catch (approveError) {
      if (!handleProtectedError(approveError)) {
        showToast(describeModerationError(approveError), 'error');
      }
    } finally {
      setApprovingId(null);
    }
  }

  const isQueue = filter === 'pending';

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <p className="eyebrow">{isQueue ? 'Review queue' : filter === 'quotes' ? '3D quote requests' : 'Event catalog'}</p>
          <h1 className="display display--page">
            {isQueue ? (
              <>
                Events <em>waiting for you</em>
              </>
            ) : filter === 'quotes' ? (
              <>Events requesting a <em>3D render</em></>
            ) : (
              <>
                Every event, <em>every organizer</em>
              </>
            )}
          </h1>
        </div>
        {isQueue && events && (
          <div className="queue-counter">
            <strong>{events.length}</strong>
            <span>{events.length === 1 ? 'event to review' : 'events to review'}</span>
          </div>
        )}
      </header>

      <div className="filter-tabs" role="tablist" aria-label="Filter by status">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            className={`filter-tabs__item ${filter === item.id ? 'is-active' : ''}`}
            onClick={() => navigateTo(item.id === 'pending' ? '/' : `/?status=${item.id}`, { keepScroll: true })}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error?.isForbidden && (
        <EmptyState icon={<ShieldIcon />} title="You do not have access to events">
          <p>{error.message}</p>
        </EmptyState>
      )}

      {error && !error.isForbidden && (
        <ErrorState title="We could not load events" message={error.message} onRetry={() => setAttempt((count) => count + 1)} />
      )}

      {!error && events === null && (
        <div className="event-table" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="event-row event-row--skeleton skeleton" />
          ))}
        </div>
      )}

      {!error && events?.length === 0 && (
        <EmptyState icon={<InboxIcon />} title={isQueue ? 'Inbox zero' : filter === 'quotes' ? 'No 3D quote requests' : 'No events here'}>
          <p>{isQueue ? 'Every submitted event has been reviewed. New submissions will appear here.' : filter === 'quotes' ? 'Organizer requests for 3D renders will appear here.' : 'No events have this status right now.'}</p>
        </EmptyState>
      )}

      {events && events.length > 0 && (
        <div className="event-table">
          {events.map((event) => (
            <div key={event.id} className="event-row event-row--office">
              <CoverThumb image={event.coverImage} seed={event.id} className="event-row__cover" />
              <Link to={`/events/${event.id}`} className="event-row__main">
                <strong className="event-row__name">{event.name}</strong>
                {event.render3dQuoteRequested && <span className="event-row__meta">3D quote requested</span>}
                <span className="event-row__meta">
                  {formatEventDate(event)} · {describePlace(event)}
                </span>
              </Link>
              <StatusBadge status={event.status} />
              {event.status === 'pending' && event.merchantId ? (
                <button type="button" className="button button--primary button--small" onClick={() => approve(event)} disabled={approvingId !== null}>
                  {approvingId === event.id ? <span className="spinner spinner--dark" /> : <CheckIcon />} Approve
                </button>
              ) : (
                <span />
              )}
              <Link to={`/events/${event.id}`} className="icon-button" aria-label={`Review ${event.name}`}>
                <ArrowRightIcon />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
