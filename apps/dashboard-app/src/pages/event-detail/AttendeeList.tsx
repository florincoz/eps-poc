import { useEffect, useState } from 'react';
import { describeError } from '../../api/api-client';
import type { EventAttendeeInterface } from '../../api/interfaces/event-attendee.interface';
import { listEventAttendees } from '../../api/merchant-api';
import { UsersIcon } from '../../components/Icons';
import { ErrorState } from '../../components/StateViews';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { formatDateTime } from '../../utils/event-format';

export function AttendeeList({ eventId, refreshKey }: { eventId: string; refreshKey: string }) {
  const { session, handleProtectedError } = useMerchantSession();
  const accessToken = session?.accessToken ?? '';
  const [attendees, setAttendees] = useState<EventAttendeeInterface[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setError(null);
    listEventAttendees(eventId, accessToken)
      .then((list) => isCurrent && setAttendees(list))
      .catch((loadError: unknown) => {
        if (isCurrent && !handleProtectedError(loadError)) {
          setError(describeError(loadError));
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [eventId, accessToken, attempt, refreshKey, handleProtectedError]);

  return (
    <section className="panel" aria-labelledby="attendees-title">
      <div className="panel__header">
        <h2 id="attendees-title" className="panel-title">
          Guest list {attendees && <span className="count-badge">{attendees.length}</span>}
        </h2>
        <span className="muted">Guests who reserved a spot.</span>
      </div>

      {error && <ErrorState title="We could not load the guest list" message={error} onRetry={() => setAttempt((count) => count + 1)} />}

      {!error && attendees === null && (
        <div className="attendee-table" aria-busy="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="skeleton" style={{ height: 48 }} />
          ))}
        </div>
      )}

      {!error && attendees?.length === 0 && (
        <div className="image-empty">
          <UsersIcon />
          <p>No one has reserved a spot yet. Once the event is live, guests who reserve appear here.</p>
        </div>
      )}

      {attendees && attendees.length > 0 && (
        <table className="attendee-table">
          <thead>
            <tr>
              <th scope="col">Guest</th>
              <th scope="col">Email</th>
              <th scope="col">Reserved on</th>
            </tr>
          </thead>
          <tbody>
            {attendees.map((attendee) => (
              <tr key={attendee.customerId}>
                <td>
                  <span className="attendee-name">
                    <span className="avatar avatar--tiny">{attendee.displayName.charAt(0).toUpperCase()}</span>
                    {attendee.displayName}
                  </span>
                </td>
                <td className="muted">{attendee.email}</td>
                <td className="muted">{formatDateTime(attendee.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
