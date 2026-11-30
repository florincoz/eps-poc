import { platformName } from '../../brand';
import { useEffect } from 'react';
import { CoverImage } from '../../components/CoverImage';
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CubeIcon,
  DownloadIcon,
  GlobeIcon,
  PinIcon,
  SearchIcon,
  ShareIcon,
} from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Link } from '../../router/router';
import { useToast } from '../../toasts/ToastProvider';
import { downloadCalendarFile } from '../../utils/calendar-file';
import { lastDiscoverPath } from '../../utils/discover-path';
import {
  describeTiming,
  formatEventSchedule,
  formatTimeZoneLabel,
  formatViewerTimeIfDifferent,
} from '../../utils/event-dates';
import { describeAddressLines, describePlace, isOnlineOnly, mapSearchUrl } from '../../utils/event-location';
import { EventGallery } from './EventGallery';
import { RsvpPanel } from './RsvpPanel';
import { TicketCheckoutPanel } from './TicketCheckoutPanel';
import { useEventDetails } from './useEventDetails';
import './event.css';

function EventPageSkeleton() {
  return (
    <div className="event-page event-page--loading" aria-busy="true" aria-label="Loading event">
      <div className="event-hero">
        <div className="event-hero__inner">
          <div className="skeleton skeleton--line" style={{ width: 160 }} />
          <div className="event-hero__grid">
            <div className="event-hero__media skeleton" />
            <div className="event-hero__info">
              <div className="skeleton skeleton--line" style={{ width: '30%' }} />
              <div className="skeleton skeleton--display" />
              <div className="skeleton skeleton--display" style={{ width: '70%' }} />
              <div className="skeleton skeleton--block" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EventPage({ eventId }: { eventId: string }) {
  const { event, status, error, refreshCounts, retry } = useEventDetails(eventId);
  const showToast = useToast();
  const backPath = lastDiscoverPath();

  useEffect(() => {
    if (event) {
      document.title = `${event.name} · ${platformName}`;
    }
    return () => {
      document.title = `${platformName} · Describe it. Find it.`;
    };
  }, [event]);

  if (status === 'loading' && !event) {
    return <EventPageSkeleton />;
  }

  if (status === 'not-found') {
    return (
      <div className="page-state">
        <EmptyState
          icon={<SearchIcon />}
          title="This event is not available"
          actions={
            <Link to="/" className="button button--primary">
              Discover other events
            </Link>
          }
        >
          <p>It may have been unpublished, removed, or the link is incomplete.</p>
        </EmptyState>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="page-state">
        <ErrorState title="We could not load this event" message={error ?? 'Please try again.'} onRetry={retry} />
      </div>
    );
  }

  const schedule = formatEventSchedule(event);
  const viewerTime = formatViewerTimeIfDifferent(event);
  const addressLines = describeAddressLines(event);
  const mapUrl = isOnlineOnly(event) ? null : mapSearchUrl(event);
  const timing = describeTiming(event);
  const pageUrl = window.location.href;

  async function shareEvent() {
    const shareData = { title: event!.name, text: `${event!.name} on ${platformName}`, url: pageUrl };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // The visitor closed the share sheet; fall back to copying the link.
      }
    }
    try {
      await navigator.clipboard.writeText(pageUrl);
      showToast('Event link copied to your clipboard.', 'info');
    } catch {
      showToast('Copy the link from your address bar to share this event.', 'info');
    }
  }

  return (
    <article className="event-page">
      <header className="event-hero">
        {event.coverImage && (
          <div className="event-hero__backdrop" style={{ backgroundImage: `url("${event.coverImage.url}")` }} aria-hidden="true" />
        )}
        <div className="event-hero__inner">
          <Link to={backPath} className="back-link">
            <ArrowLeftIcon /> {backPath.includes('?q=') ? 'Back to your results' : 'Back to discovery'}
          </Link>

          <div className="event-hero__grid">
            <div className="event-hero__media">
              <CoverImage image={event.coverImage} seed={event.id} name={event.name} />
            </div>

            <div className="event-hero__info">
              <p className={`event-hero__timing ${timing === 'Happening now' ? 'is-live' : ''}`}>{timing}</p>
              <h1 className="display display--event">{event.name}</h1>

              <ul className="event-facts">
                <li>
                  <span className="event-facts__icon">
                    <CalendarIcon />
                  </span>
                  <div>
                    <strong>{schedule.day}</strong>
                    <span>{schedule.time}</span>
                    <span className="event-facts__subtle">{formatTimeZoneLabel(event)}</span>
                    {viewerTime && <span className="event-facts__subtle">Your local time: {viewerTime}</span>}
                  </div>
                </li>
                {!isOnlineOnly(event) && (
                  <li>
                    <span className="event-facts__icon">
                      <PinIcon />
                    </span>
                    <div>
                      <strong>{event.venueName ?? describePlace(event)}</strong>
                      {addressLines.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                      {mapUrl && (
                        <a className="text-link" href={mapUrl} target="_blank" rel="noreferrer">
                          Open in maps <ArrowUpRightIcon />
                        </a>
                      )}
                    </div>
                  </li>
                )}
                {event.onlineUrl && (
                  <li>
                    <span className="event-facts__icon">
                      <GlobeIcon />
                    </span>
                    <div>
                      <strong>{isOnlineOnly(event) ? 'Online event' : 'Also streaming online'}</strong>
                      <a className="text-link" href={event.onlineUrl} target="_blank" rel="noreferrer">
                        Open event link <ArrowUpRightIcon />
                      </a>
                    </div>
                  </li>
                )}
              </ul>

              <div className="event-hero__actions">
                {event.render3dUrl === '/3d/nibiru' ? (
                  <Link to={`/3d/nibiru?event=${encodeURIComponent(event.id)}`} className="button button--primary">
                    <CubeIcon /> See in 3D
                  </Link>
                ) : event.render3dUrl && /^https?:\/\//i.test(event.render3dUrl) && (
                  <a href={event.render3dUrl} className="button button--primary" target="_blank" rel="noreferrer">
                    <CubeIcon /> See in 3D
                  </a>
                )}
                <button type="button" className="button button--ghost" onClick={() => downloadCalendarFile(event, pageUrl)}>
                  <DownloadIcon /> Add to calendar
                </button>
                <button type="button" className="button button--ghost" onClick={shareEvent}>
                  <ShareIcon /> Share
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="event-body">
        <div className="event-body__main">
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="panel-title">
              About this event
            </h2>
            {event.description ? (
              <p className="event-description">{event.description}</p>
            ) : (
              <p className="muted">The organizer has not added a description yet.</p>
            )}
          </section>
          {event.images.length > 1 && <EventGallery images={event.images} eventName={event.name} />}
        </div>

        <aside className="event-body__aside" aria-label={event.paidTicketsEnabled ? 'Tickets and likes' : 'Reserve a spot and likes'}>
          {event.paidTicketsEnabled
            ? <TicketCheckoutPanel event={event} onLikeChanged={refreshCounts} />
            : <RsvpPanel event={event} onParticipationChanged={refreshCounts} />}
        </aside>
      </div>
    </article>
  );
}
