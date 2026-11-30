import { platformName } from '../../brand';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import type { MerchantEventDetailsInterface } from '../../api/interfaces/merchant-event-details.interface';
import { deleteMerchantEvent, getMerchantEvent } from '../../api/merchant-api';
import { Dialog } from '../../components/Dialog';
import { CoverThumb, StatusBadge } from '../../components/EventVisuals';
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  ChartIcon,
  EditIcon,
  GlobeIcon,
  HeartIcon,
  InfoIcon,
  PinIcon,
  TrashIcon,
  UsersIcon,
} from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Link, navigateTo } from '../../router/router';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { useToast } from '../../toasts/ToastProvider';
import { formatEventDate } from '../../utils/event-format';
import { AttendeeList } from './AttendeeList';
import { ImageManager } from './ImageManager';
import { TicketSetupPanel } from './TicketSetupPanel';

const customerAppUrl = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173';

const statusExplanations = {
  draft: 'This event is a draft and is not visible to guests.',
  pending: 'Office is reviewing this event. Guests will see it once it is approved.',
  published: 'This event is live. Guests can find it, reserve spots and like it.',
  cancelled: 'This event is cancelled and hidden from guests.',
};

export function EventDetailPage({ eventId }: { eventId: string }) {
  const { session, handleProtectedError } = useMerchantSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? '';
  const [event, setEvent] = useState<MerchantEventDetailsInterface | null>(null);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadEvent = useCallback(async () => {
    try {
      setEvent(await getMerchantEvent(eventId, accessToken));
      setError(null);
    } catch (loadError) {
      if (!handleProtectedError(loadError)) {
        const isMissing = loadError instanceof ApiError && (loadError.status === 404 || loadError.status === 400);
        setError({ message: describeError(loadError), isMissing });
      }
    }
  }, [eventId, accessToken, handleProtectedError]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteMerchantEvent(eventId, accessToken);
      showToast('Event deleted. Its history is preserved.');
      navigateTo('/');
    } catch (deleteError) {
      if (!handleProtectedError(deleteError)) {
        showToast(describeError(deleteError), 'error');
      }
      setIsDeleting(false);
      setIsConfirmingDelete(false);
    }
  }

  if (error?.isMissing) {
    return (
      <div className="page">
        <EmptyState
          title="This event is not available"
          actions={
            <Link to="/" className="button button--primary">
              Back to events
            </Link>
          }
        >
          <p>It may have been deleted, or it belongs to another organizer.</p>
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
        <div className="skeleton" style={{ height: 220, marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    );
  }

  const fill = event.capacity ? Math.min(event.attendeeCount / event.capacity, 1) : null;

  return (
    <div className="page">
      <Link to="/" className="back-link">
        <ArrowLeftIcon /> Back to events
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
                <PinIcon /> {[event.venueName, event.address, event.city, event.countryCode].filter(Boolean).join(', ')}
              </li>
            )}
            {event.onlineUrl && (
              <li>
                <GlobeIcon /> {event.onlineUrl}
              </li>
            )}
          </ul>
          <div className="detail-hero__actions">
            <Link to={`/events/${event.id}/edit`} className="button button--ghost">
              <EditIcon /> Edit details
            </Link>
            <Link to={`/events/${event.id}/analytics`} className="button button--ghost">
              <ChartIcon /> Analytics
            </Link>
            {event.status === 'published' && (
              <a className="button button--quiet" href={`${customerAppUrl}/events/${event.id}`} target="_blank" rel="noreferrer">
                <ArrowUpRightIcon /> View as guest
              </a>
            )}
            <button type="button" className="button button--danger" onClick={() => setIsConfirmingDelete(true)}>
              <TrashIcon /> Delete
            </button>
          </div>
        </div>
      </header>

      <div className={`notice notice--${event.status}`}>
        <InfoIcon />
        <span>{statusExplanations[event.status]}</span>
      </div>

      {(event.render3dUrl || event.render3dQuoteRequested) && (
        <section className="panel">
          <h2 className="panel-title">3D experience</h2>
          {event.render3dUrl ? (
            <a
              className="button button--quiet"
              href={event.render3dUrl === '/3d/nibiru' ? `${customerAppUrl}${event.render3dUrl}` : event.render3dUrl}
              target="_blank"
              rel="noreferrer"
            >
              <ArrowUpRightIcon /> Open 3D render
            </a>
          ) : (
            <>
              <p>Quote requested from EPS.</p>
              {event.render3dQuoteBrief && <p className="detail-description">{event.render3dQuoteBrief}</p>}
            </>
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
          {fill !== null && (
            <span className={`meter ${fill >= 0.85 ? 'is-hot' : ''}`}>
              <span style={{ width: `${fill * 100}%` }} />
            </span>
          )}
        </div>
        <div className="stat-card">
          <span className="stat-card__label">
            <HeartIcon /> Likes
          </span>
          <strong className="stat-card__value">{event.likeCount}</strong>
          <span className="stat-card__hint">From guests on the list</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Photos</span>
          <strong className="stat-card__value">{event.images.length}</strong>
          <span className="stat-card__hint">{event.images.length ? 'First one is the cover' : 'Add a cover photo'}</span>
        </div>
      </div>

      {event.description && (
        <section className="panel">
          <h2 className="panel-title">Description</h2>
          <p className="detail-description">{event.description}</p>
        </section>
      )}

      <TicketSetupPanel key={event.id} eventId={event.id} timeZone={event.timeZone} published={event.status === 'published'} />
      <ImageManager eventId={event.id} images={event.images} onImagesChanged={loadEvent} />
      <AttendeeList eventId={event.id} refreshKey={event.updatedAt} />

      {isConfirmingDelete && (
        <Dialog label="Delete event" onClose={() => setIsConfirmingDelete(false)} className="confirm-dialog">
          <h2 className="panel-title">Delete “{event.name}”?</h2>
          <p className="muted">
            Guests will no longer see this event and its guest list closes. {platformName} keeps its history, but
            you cannot restore it from the dashboard.
          </p>
          <div className="confirm-dialog__actions">
            <button type="button" className="button button--quiet" onClick={() => setIsConfirmingDelete(false)}>
              Keep event
            </button>
            <button type="button" className="button button--danger" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <span className="spinner" /> : <TrashIcon />} Delete event
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
