import { useEffect, useState } from 'react';
import { describeError } from '../../api/api-client';
import { listAssignedEvents } from '../../api/auth-api';
import type { EventInterface } from '../../api/interfaces/event.interface';
import { TicketIcon } from '../../components/Icons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Link } from '../../router/router';
import { useSession } from '../../session/SessionProvider';
import { hasEnded } from '../../utils/event-dates';
import { AssignedEventTicket } from './AssignedEventTicket';

export function AssignedEventsSection({ accessToken }: { accessToken: string }) {
  const { handleProtectedError } = useSession();
  const [events, setEvents] = useState<EventInterface[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setError(null);
    setEvents(null);
    listAssignedEvents(accessToken)
      .then((assigned) => isCurrent && setEvents(assigned))
      .catch((loadError: unknown) => {
        if (isCurrent && !handleProtectedError(loadError)) {
          setError(describeError(loadError));
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, attempt, handleProtectedError]);

  if (error) {
    return <ErrorState title="We could not load your events" message={error} onRetry={() => setAttempt((count) => count + 1)} />;
  }

  if (events === null) {
    return (
      <div className="ticket-list" aria-busy="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className="ticket ticket--skeleton skeleton" />
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <EmptyState
        icon={<TicketIcon />}
        title="You are not on any guest lists yet"
        actions={
          <Link to="/" className="button button--primary">
            Discover events
          </Link>
        }
      >
        <p>Reserve a spot at an event and it will show up here.</p>
      </EmptyState>
    );
  }

  const upcoming = events.filter((event) => !hasEnded(event));
  const past = events.filter((event) => hasEnded(event));

  return (
    <div className="assigned-events">
      {upcoming.length > 0 && (
        <section>
          <h2 className="panel-title">
            Coming up <span className="count-badge">{upcoming.length}</span>
          </h2>
          <div className="ticket-list">
            {upcoming.map((event) => (
              <AssignedEventTicket key={event.id} event={event} accessToken={accessToken} />
            ))}
          </div>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="panel-title">
            Past events <span className="count-badge">{past.length}</span>
          </h2>
          <div className="ticket-list">
            {past.map((event) => (
              <AssignedEventTicket key={event.id} event={event} accessToken={accessToken} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
