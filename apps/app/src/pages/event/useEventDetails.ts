import { useCallback, useEffect, useState } from 'react';
import { ApiError, describeError, isAbortError } from '../../api/api-client';
import { getPublishedEvent } from '../../api/events-api';
import type { EventDetailsInterface } from '../../api/interfaces/event-details.interface';

type EventDetailsStatus = 'loading' | 'ready' | 'not-found' | 'error';

export function useEventDetails(eventId: string) {
  const [event, setEvent] = useState<EventDetailsInterface | null>(null);
  const [status, setStatus] = useState<EventDetailsStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    getPublishedEvent(eventId, controller.signal)
      .then((details) => {
        setEvent(details);
        setStatus('ready');
      })
      .catch((loadError: unknown) => {
        if (isAbortError(loadError)) {
          return;
        }
        const isMissing =
          loadError instanceof ApiError && (loadError.status === 404 || loadError.status === 400);
        setStatus(isMissing ? 'not-found' : 'error');
        setError(describeError(loadError));
      });
    return () => controller.abort();
  }, [eventId, attempt]);

  const refreshCounts = useCallback(async () => {
    try {
      setEvent(await getPublishedEvent(eventId));
    } catch {
      // Keep the counts already on screen when a background refresh fails.
    }
  }, [eventId]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { event, status, error, refreshCounts, retry };
}
