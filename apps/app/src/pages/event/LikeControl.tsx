import { useState } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import { likeEvent, unlikeEvent } from '../../api/events-api';
import type { EventDetailsInterface } from '../../api/interfaces/event-details.interface';
import { HeartIcon } from '../../components/Icons';
import { useSession } from '../../session/SessionProvider';

export function LikeControl({
  event,
  onLikeChanged,
}: {
  event: EventDetailsInterface;
  onLikeChanged: () => Promise<void>;
}) {
  const {
    session,
    assignedEventIds,
    likeStates,
    rememberLikeState,
    requestSignIn,
    handleProtectedError,
    refreshAssignedEvents,
  } = useSession();
  const [pendingAction, setPendingAction] = useState<'like' | 'unlike' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPopping, setIsPopping] = useState(false);

  const likeState = likeStates[event.id];
  const isAssigned = assignedEventIds?.has(event.id) ?? false;
  const isCheckingAssignment = Boolean(session) && assignedEventIds === null;
  const likeLabel = `${event.likeCount} ${event.likeCount === 1 ? 'like' : 'likes'}`;

  async function changeLike(action: 'like' | 'unlike') {
    if (!session) {
      return;
    }
    setPendingAction(action);
    setError(null);
    try {
      if (action === 'like') {
        await likeEvent(event.id, session.accessToken);
        setIsPopping(true);
        window.setTimeout(() => setIsPopping(false), 600);
      } else {
        await unlikeEvent(event.id, session.accessToken);
      }
      rememberLikeState(event.id, action === 'like' ? 'liked' : 'not-liked');
      await onLikeChanged();
    } catch (likeError) {
      if (handleProtectedError(likeError)) {
        return;
      }
      if (likeError instanceof ApiError && likeError.status === 403) {
        setError('Only guests of this event can like it. Reserve a spot first.');
        void refreshAssignedEvents();
      } else {
        setError(describeError(likeError));
      }
    } finally {
      setPendingAction(null);
    }
  }

  if (!session) {
    return (
      <div className="like-control">
        <button
          type="button"
          className="like-button"
          onClick={() => requestSignIn({ reason: 'Sign in to like events on your guest list.', eventId: event.id, eventName: event.name })}
        >
          <HeartIcon /> <span>Like</span>
        </button>
        <span className="like-control__count">{likeLabel}</span>
      </div>
    );
  }

  if (isCheckingAssignment || !isAssigned) {
    return (
      <div className="like-control">
        <button type="button" className="like-button" disabled>
          <HeartIcon /> <span>Like</span>
        </button>
        <span className="like-control__count">{likeLabel}</span>
        {!isCheckingAssignment && (
          <p className="like-control__hint">Reserve a spot to like this event.</p>
        )}
      </div>
    );
  }

  const isLiked = likeState === 'liked';
  const isBusy = pendingAction !== null;

  return (
    <div className="like-control">
      <button
        type="button"
        className={`like-button ${isLiked ? 'is-liked' : ''} ${isPopping ? 'is-popping' : ''}`}
        onClick={() => changeLike(isLiked ? 'unlike' : 'like')}
        disabled={isBusy}
        aria-pressed={likeState === undefined ? undefined : isLiked}
      >
        <HeartIcon filled={isLiked} />
        <span>{isLiked ? 'Liked' : 'Like'}</span>
      </button>
      <span className="like-control__count">{likeLabel}</span>
      {likeState === undefined && (
        <p className="like-control__hint">
          Liked this before?{' '}
          <button type="button" className="text-button" onClick={() => changeLike('unlike')} disabled={isBusy}>
            Remove your like
          </button>
        </p>
      )}
      {error && <p className="like-control__error">{error}</p>}
    </div>
  );
}
