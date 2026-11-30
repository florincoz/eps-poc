import { useEffect, useState } from 'react';
import { listPublishedEvents } from '../../api/events-api';
import type { EventSummaryInterface } from '../../api/interfaces/event-summary.interface';
import { featuredEventName, platformName } from '../../brand';
import { CoverImage } from '../../components/CoverImage';
import { ArrowRightIcon, CalendarIcon, PinIcon, SparkleIcon, TicketIcon } from '../../components/Icons';
import { Link } from '../../router/router';
import { describeTiming, formatShortSchedule, hasEnded } from '../../utils/event-dates';
import { describePlace } from '../../utils/event-location';

function isFeaturedEvent(event: EventSummaryInterface): boolean {
  return event.name.toLowerCase().includes(featuredEventName.toLowerCase());
}

export function FeaturedEventSpotlight() {
  const [featuredEvents, setFeaturedEvents] = useState<EventSummaryInterface[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    listPublishedEvents({ limit: 100, offset: 0, signal: controller.signal })
      .then((events) => setFeaturedEvents(events.filter(isFeaturedEvent)))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const upcoming = featuredEvents.filter((event) => !hasEnded(event));
  const mainEvent = upcoming[0] ?? featuredEvents[featuredEvents.length - 1];
  if (!mainEvent) {
    return null;
  }
  const otherDates = upcoming.filter((event) => event.id !== mainEvent.id).slice(0, 3);

  return (
    <section className="spotlight" aria-labelledby="spotlight-title">
      <Link to={`/events/${mainEvent.id}`} className="spotlight__card">
        <div className="spotlight__media">
          <CoverImage image={mainEvent.coverImage} seed={mainEvent.id} name={mainEvent.name} />
        </div>
        <div className="spotlight__planet" aria-hidden="true" />
        <div className="spotlight__content">
          <p className="spotlight__eyebrow">
            <SparkleIcon /> Featured event
          </p>
          <h2 id="spotlight-title" className="spotlight__title">
            {mainEvent.name}
          </h2>
          <ul className="spotlight__facts">
            <li>
              <CalendarIcon /> {formatShortSchedule(mainEvent)}
            </li>
            <li>
              <PinIcon /> {describePlace(mainEvent)}
            </li>
            <li>
              <TicketIcon />{' '}
              {mainEvent.capacity ? `${mainEvent.capacity.toLocaleString()} spots` : 'Open guest list'}
            </li>
          </ul>
          {mainEvent.description && <p className="spotlight__description">{mainEvent.description}</p>}
          <div className="spotlight__footer">
            <span className="button button--light button--large">
              Get your spot <ArrowRightIcon />
            </span>
            <span className="spotlight__timing">
              {describeTiming(mainEvent)} · on {platformName}
            </span>
          </div>
        </div>
      </Link>

      {otherDates.length > 0 && (
        <div className="spotlight__more">
          <span className="spotlight__more-label">More {featuredEventName} dates</span>
          {otherDates.map((event) => (
            <Link key={event.id} to={`/events/${event.id}`} className="chip">
              {event.name} · {formatShortSchedule(event)}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
