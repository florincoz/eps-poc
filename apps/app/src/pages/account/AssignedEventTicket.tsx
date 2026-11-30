import { useEffect, useState } from 'react';
import { getAttendance, getPublishedEvent } from '../../api/events-api';
import type { AttendanceStatus } from '../../api/interfaces/attendance.interface';
import type { EventDetailsInterface } from '../../api/interfaces/event-details.interface';
import type { EventInterface } from '../../api/interfaces/event.interface';
import { CoverImage } from '../../components/CoverImage';
import { ArrowRightIcon, ClockIcon, HeartIcon, PinIcon, UsersIcon } from '../../components/Icons';
import { Link } from '../../router/router';
import { describeTiming, formatDateBadge, formatShortSchedule } from '../../utils/event-dates';
import { describePlace } from '../../utils/event-location';

export function AssignedEventTicket({ event, accessToken }: { event: EventInterface; accessToken: string }) {
  const [details, setDetails] = useState<EventDetailsInterface | null>(null);
  const [attendance, setAttendance] = useState<AttendanceStatus | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    getPublishedEvent(event.id, controller.signal).then(setDetails).catch(() => undefined);
    getAttendance(event.id, accessToken)
      .then((response) => !controller.signal.aborted && setAttendance(response.status))
      .catch(() => !controller.signal.aborted && setAttendance(null));
    return () => controller.abort();
  }, [event.id, accessToken]);

  const badge = formatDateBadge(event);
  const timing = describeTiming(event);

  return (
    <Link to={`/events/${event.id}`} className={`ticket ${timing === 'Ended' ? 'is-past' : ''}`}>
      <div className="ticket__date">
        <span>{badge.month}</span>
        <strong>{badge.day}</strong>
        <span>{badge.weekday}</span>
      </div>
      <div className="ticket__perforation" aria-hidden="true" />
      <CoverImage className="ticket__cover" image={details?.coverImage} seed={event.id} name={event.name} />
      <div className="ticket__body">
        <span className={`ticket__timing ${timing === 'Happening now' ? 'is-live' : ''}`}>{timing}</span>
        <h3 className="ticket__title">{event.name}</h3>
        <p className="ticket__meta">
          <span>
            <ClockIcon /> {formatShortSchedule(event)}
          </span>
          <span>
            <PinIcon /> {describePlace(event)}
          </span>
        </p>
      </div>
      <div className="ticket__side">
        {attendance === undefined ? (
          <span className="status-pill status-pill--loading">Checking…</span>
        ) : attendance === 'attending' ? (
          <span className="status-pill status-pill--going">Going</span>
        ) : attendance === 'declined' ? (
          <span className="status-pill status-pill--declined">Can’t go</span>
        ) : (
          <span className="status-pill">Not reserved yet</span>
        )}
        {details && (
          <span className="ticket__stats">
            <span>
              <UsersIcon /> {details.attendeeCount}
            </span>
            <span>
              <HeartIcon /> {details.likeCount}
            </span>
          </span>
        )}
        <span className="ticket__open" aria-hidden="true">
          <ArrowRightIcon />
        </span>
      </div>
    </Link>
  );
}
