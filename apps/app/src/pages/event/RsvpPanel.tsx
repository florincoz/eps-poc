import { useEffect, useState } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import { getAttendance, updateAttendance } from '../../api/events-api';
import type { AttendanceStatus } from '../../api/interfaces/attendance.interface';
import type { EventDetailsInterface } from '../../api/interfaces/event-details.interface';
import { CheckIcon, LockIcon, UsersIcon, WarningIcon } from '../../components/Icons';
import { useSession } from '../../session/SessionProvider';
import { useToast } from '../../toasts/ToastProvider';
import { hasEnded } from '../../utils/event-dates';
import { LikeControl } from './LikeControl';

export function RsvpPanel({
  event,
  onParticipationChanged,
}: {
  event: EventDetailsInterface;
  onParticipationChanged: () => Promise<void>;
}) {
  const { session, requestSignIn, handleProtectedError, refreshAssignedEvents } = useSession();
  const showToast = useToast();
  const accessToken = session?.accessToken ?? null;
  const [status, setStatus] = useState<AttendanceStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [savingStatus, setSavingStatus] = useState<AttendanceStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectedAsFull, setRejectedAsFull] = useState(false);

  useEffect(() => {
    setStatus(null);
    setError(null);
    setRejectedAsFull(false);
    if (!accessToken) {
      return;
    }
    let isCurrent = true;
    setIsLoadingStatus(true);
    getAttendance(event.id, accessToken)
      .then((attendance) => isCurrent && setStatus(attendance.status))
      .catch((loadError: unknown) => {
        if (isCurrent && !handleProtectedError(loadError)) {
          setError(describeError(loadError));
        }
      })
      .finally(() => isCurrent && setIsLoadingStatus(false));
    return () => {
      isCurrent = false;
    };
  }, [event.id, accessToken, handleProtectedError]);

  const capacity = event.capacity;
  const spotsLeft = capacity === null ? null : Math.max(capacity - event.attendeeCount, 0);
  const isFull = rejectedAsFull || (spotsLeft === 0 && status !== 'attending');
  const fillRatio = capacity ? Math.min(event.attendeeCount / capacity, 1) : 0;
  const isOver = hasEnded(event);

  async function respond(nextStatus: AttendanceStatus) {
    if (!accessToken) {
      requestSignIn({
        reason: `Sign in to reserve your spot at ${event.name}.`,
        eventId: event.id,
        eventName: event.name,
      });
      return;
    }
    setSavingStatus(nextStatus);
    setError(null);
    try {
      const attendance = await updateAttendance(event.id, nextStatus, accessToken);
      setStatus(attendance.status);
      setRejectedAsFull(false);
      showToast(
        nextStatus === 'attending'
          ? `You are on the guest list for ${event.name}.`
          : 'Thanks for letting us know. We updated your reply.',
      );
      await Promise.all([onParticipationChanged(), refreshAssignedEvents()]);
    } catch (saveError) {
      if (handleProtectedError(saveError)) {
        return;
      }
      if (saveError instanceof ApiError && saveError.status === 409) {
        setRejectedAsFull(true);
        void onParticipationChanged();
      } else if (saveError instanceof ApiError && saveError.status === 404) {
        setError('This event is no longer taking reservations.');
      } else {
        setError(describeError(saveError));
      }
    } finally {
      setSavingStatus(null);
    }
  }

  return (
    <div className="rsvp-card">
      <div className="rsvp-card__capacity">
        <div className="rsvp-card__count">
          <UsersIcon />
          <span>
            <strong>{event.attendeeCount}</strong> going
          </span>
          <span className="rsvp-card__spots">
            {capacity === null
              ? 'Open guest list'
              : spotsLeft === 0
                ? 'Fully booked'
                : `${spotsLeft} of ${capacity} spots left`}
          </span>
        </div>
        {capacity !== null && (
          <div
            className={`capacity-meter ${fillRatio >= 0.85 ? 'is-hot' : ''}`}
            role="meter"
            aria-valuemin={0}
            aria-valuemax={capacity}
            aria-valuenow={event.attendeeCount}
            aria-label="Guest list capacity"
          >
            <span style={{ width: `${fillRatio * 100}%` }} />
          </div>
        )}
      </div>

      <div className="rsvp-card__divider" />

      {isOver ? (
        <div className="rsvp-card__notice">
          <p className="rsvp-card__title">This event has ended</p>
          <p className="muted">Reservations are closed. Find something new on the discovery page.</p>
        </div>
      ) : !session ? (
        <div className="rsvp-card__guest">
          <p className="rsvp-card__title">Will you be there?</p>
          <p className="muted">Sign in to reserve your spot. New here? Create an account and we will add you to this event.</p>
          <button
            type="button"
            className="button button--primary button--large button--block"
            onClick={() => requestSignIn({ reason: `Sign in to reserve your spot at ${event.name}.`, eventId: event.id, eventName: event.name })}
          >
            <LockIcon /> Sign in to reserve a spot
          </button>
          <button
            type="button"
            className="button button--ghost button--block"
            onClick={() =>
              requestSignIn({
                initialMode: 'register',
                reason: `Create an account and join the guest list for ${event.name}.`,
                eventId: event.id,
                eventName: event.name,
              })
            }
          >
            Create an account
          </button>
        </div>
      ) : (
        <div className="rsvp-card__member">
          <p className="rsvp-card__title">
            {isLoadingStatus
              ? 'Checking your spot…'
              : status === 'attending'
                ? 'You are going'
                : status === 'declined'
                  ? 'You said you can’t make it'
                  : 'Will you be there?'}
          </p>

          {status === 'attending' && (
            <p className="rsvp-card__confirmed">
              <CheckIcon /> Your spot is saved on the guest list.
            </p>
          )}

          {isFull && (
            <div className="full-banner" role="alert">
              <WarningIcon />
              <div>
                <strong>This event is full</strong>
                <span>
                  All {capacity ?? ''} spots are taken. If someone cancels, a spot opens up here.
                </span>
              </div>
            </div>
          )}

          <div className="rsvp-choice" role="group" aria-label="Will you attend?">
            <button
              type="button"
              className={`rsvp-choice__option ${status === 'attending' ? 'is-selected' : ''}`}
              onClick={() => respond('attending')}
              disabled={isLoadingStatus || savingStatus !== null || (isFull && status !== 'attending')}
              aria-pressed={status === 'attending'}
            >
              {savingStatus === 'attending' ? <span className="spinner" /> : <CheckIcon />}
              I’m going
            </button>
            <button
              type="button"
              className={`rsvp-choice__option rsvp-choice__option--decline ${status === 'declined' ? 'is-selected' : ''}`}
              onClick={() => respond('declined')}
              disabled={isLoadingStatus || savingStatus !== null}
              aria-pressed={status === 'declined'}
            >
              {savingStatus === 'declined' && <span className="spinner" />}
              Can’t make it
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          <WarningIcon /> {error}
        </p>
      )}

      <div className="rsvp-card__divider" />
      <LikeControl event={event} onLikeChanged={onParticipationChanged} />
    </div>
  );
}
