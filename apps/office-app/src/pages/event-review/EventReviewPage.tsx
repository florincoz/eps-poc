import { platformName } from '../../brand';
import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../api/api-client';
import type { ModeratedEventDetailsInterface } from '../../api/interfaces/moderated-event-details.interface';
import { approveEvent, getModeratedEvent, removeEvent } from '../../api/office-api';
import { Dialog } from '../../components/Dialog';
import { CoverThumb, StatusBadge } from '../../components/EventVisuals';
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  GlobeIcon,
  HeartIcon,
  InfoIcon,
  PinIcon,
  TrashIcon,
  UsersIcon,
} from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Link, navigateTo } from '../../router/router';
import { useOfficeSession } from '../../session/OfficeSessionProvider';
import { useToast } from '../../toasts/ToastProvider';
import { formatDateTime, formatEventDate } from '../../utils/event-format';
import { describeModerationError } from '../../utils/moderation-errors';
import { TicketFeesPanel } from './TicketFeesPanel';
import { VenueGatePanel } from './VenueGatePanel';

const customerAppUrl = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173';

export function EventReviewPage({ eventId }: { eventId: string }) {
  const { session, handleProtectedError } = useOfficeSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const [event, setEvent] = useState<ModeratedEventDetailsInterface | null>(null);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);
  const [action, setAction] = useState<'approve' | 'remove' | null>(null);
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  const loadEvent = useCallback(async () => {
    try {
      setEvent(await getModeratedEvent(eventId, accessToken));
      setError(null);
    } catch (loadError) {
      if (!handleProtectedError(loadError)) {
        setError({
          message: describeModerationError(loadError),
          isMissing: loadError instanceof ApiError && (loadError.status === 404 || loadError.status === 400),
        });
      }
    }
  }, [eventId, accessToken, handleProtectedError]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  async function approve() {
    setAction('approve');
    try {
      await approveEvent(eventId, accessToken);
      showToast('Approved. The event is now live for guests.');
      await loadEvent();
    } catch (approveError) {
      if (!handleProtectedError(approveError)) {
        showToast(describeModerationError(approveError), 'error');
      }
    } finally {
      setAction(null);
    }
  }

  async function remove() {
    setAction('remove');
    try {
      await removeEvent(eventId, accessToken);
      showToast('Event removed. Its history is preserved.');
      navigateTo('/?status=all');
    } catch (removeError) {
      if (!handleProtectedError(removeError)) {
        showToast(describeModerationError(removeError), 'error');
      }
      setAction(null);
      setIsConfirmingRemoval(false);
    }
  }

  if (error?.isMissing) {
    return (
      <div className="page">
        <EmptyState
          title="This event is not available"
          actions={
            <Link to="/" className="button button--primary">
              Back to the queue
            </Link>
          }
        >
          <p>It may have been removed already.</p>
        </EmptyState>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <ErrorState title="We could not load this event" message={error.message} onRetry={loadEvent} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="page" aria-busy="true">
        <div className="skeleton" style={{ height: 40, width: 180, marginBottom: 24 }} />
        <div className="skeleton" style={{ height: 240, marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 300 }} />
      </div>
    );
  }

  const canApprove = event.status === 'pending' && Boolean(event.merchantId);

  return (
    <div className="page">
      <Link to={event.status === 'pending' ? '/' : '/?status=all'} className="back-link">
        <ArrowLeftIcon /> {event.status === 'pending' ? 'Back to the queue' : 'Back to all events'}
      </Link>

      <header className="detail-hero">
        <CoverThumb image={event.coverImage} seed={event.id} className="detail-hero__cover" />
        <div className="detail-hero__info">
          <StatusBadge status={event.status} />
          <h1 className="display display--page">{event.name}</h1>
          <ul className="detail-facts">
            <li>
              <CalendarIcon /> {formatEventDate(event)} · {event.timeZone.replace(/_/g, ' ')}
            </li>
            {(event.venueName || event.city) && (
              <li>
                <PinIcon /> {[event.venueName, event.address, event.postalCode, event.city, event.countryCode].filter(Boolean).join(', ')}
              </li>
            )}
            {event.onlineUrl && (
              <li>
                <GlobeIcon /> {event.onlineUrl}
              </li>
            )}
          </ul>
          <div className="detail-hero__actions">
            {canApprove && (
              <button type="button" className="button button--primary" onClick={approve} disabled={action !== null}>
                {action === 'approve' ? <span className="spinner spinner--dark" /> : <CheckIcon />} Approve and publish
              </button>
            )}
            {event.status === 'published' && (
              <a className="button button--ghost" href={`${customerAppUrl}/events/${event.id}`} target="_blank" rel="noreferrer">
                <ArrowUpRightIcon /> View on guest site
              </a>
            )}
            <Link to={`/events/${event.id}/analytics`} className="button button--ghost">
              <ChartIcon /> Analytics
            </Link>
            <button type="button" className="button button--danger" onClick={() => setIsConfirmingRemoval(true)} disabled={action !== null || Boolean(event.gatesFrozenAt)}>
              <TrashIcon /> Remove
            </button>
          </div>
        </div>
      </header>

      <div className={`notice notice--${event.status}`}>
        <InfoIcon />
        <span>
          {canApprove
            ? 'Submitted by an organizer and waiting for review. Approving publishes it to guests and smart search.'
            : event.status === 'pending'
              ? 'This event has no organizer, so it cannot be approved from the office queue.'
              : event.status === 'published'
                ? event.gatesFrozenAt ? 'Live for guests. Sales and resale are closed for venue check-in.'
                  : 'Live for guests. Organizer edits will send it back to this queue.'
                : 'Not visible to guests.'}
        </span>
      </div>

      {(event.render3dUrl || event.render3dQuoteRequested) && (
        <section className="panel">
          <h2 className="panel-title">3D experience</h2>
          {event.render3dQuoteRequested && (
            <>
              <p>Organizer requested a 3D render quote from EPS.</p>
              {event.render3dQuoteBrief && <p className="detail-description">{event.render3dQuoteBrief}</p>}
              {event.organizerEmail && (
                <a className="button button--ghost" href={`mailto:${encodeURIComponent(event.organizerEmail)}?subject=${encodeURIComponent(`3D render quote for ${event.name}`)}`}>
                  Email organizer
                </a>
              )}
            </>
          )}
          {event.render3dUrl && (
            <a
              className="button button--ghost"
              href={event.render3dUrl === '/3d/nibiru' ? `${customerAppUrl}${event.render3dUrl}` : event.render3dUrl}
              target="_blank"
              rel="noreferrer"
            >
              <ArrowUpRightIcon /> Open 3D render
            </a>
          )}
        </section>
      )}

      <div className="stat-row">
        <div className="stat-card">
          <span className="stat-card__label">
            <UsersIcon /> Attending
          </span>
          <strong className="stat-card__value">{event.attendeeCount}</strong>
          <span className="stat-card__hint">{event.capacity ? `of ${event.capacity} spots` : 'Open guest list'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <HeartIcon /> Likes
          </span>
          <strong className="stat-card__value">{event.likeCount}</strong>
          <span className="stat-card__hint">From assigned guests</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Submitted</span>
          <strong className="stat-card__value stat-card__value--small">{formatDateTime(event.createdAt)}</strong>
          <span className="stat-card__hint">Last change {formatDateTime(event.updatedAt)}</span>
        </div>
      </div>

      <section className="panel">
        <h2 className="panel-title">Description</h2>
        {event.description ? (
          <p className="detail-description">{event.description}</p>
        ) : (
          <p className="muted">The organizer did not add a description.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="panel-title">
            Photos <span className="count-badge">{event.images.length}</span>
          </h2>
          <span className="muted">Check that photos are appropriate and match the event.</span>
        </div>
        {event.images.length === 0 ? (
          <p className="muted">No photos submitted.</p>
        ) : (
          <ol className="image-grid">
            {event.images.map((image, index) => (
              <li key={image.id} className="image-tile">
                <img src={image.url} alt={image.altText ?? ''} loading="lazy" />
                {index === 0 && <span className="image-tile__cover">Cover</span>}
                {image.altText && <span className="image-tile__alt">{image.altText}</span>}
              </li>
            ))}
          </ol>
        )}
      </section>

      {event.merchantId && (
        <>
          <TicketFeesPanel eventId={event.id} merchantId={event.merchantId} />
          <p className="muted mono">Organizer ID · {event.merchantId}</p>
        </>
      )}
      {event.status === 'published' && event.hasPaidTicketing && (
        <VenueGatePanel key={event.id} eventId={event.id} frozen={Boolean(event.gatesFrozenAt)} onFinalize={() => void loadEvent()} />
      )}

      {isConfirmingRemoval && (
        <Dialog label="Remove event" onClose={() => setIsConfirmingRemoval(false)} className="confirm-dialog">
          <h2 className="panel-title">Remove “{event.name}”?</h2>
          <p className="muted">
            The event disappears for guests and its organizer. {platformName} preserves its history for
            auditing, but it cannot be restored from the office.
          </p>
          <div className="confirm-dialog__actions">
            <button type="button" className="button button--quiet" onClick={() => setIsConfirmingRemoval(false)}>
              Cancel
            </button>
            <button type="button" className="button button--danger" onClick={remove} disabled={action !== null}>
              {action === 'remove' ? <span className="spinner" /> : <TrashIcon />} Remove event
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
