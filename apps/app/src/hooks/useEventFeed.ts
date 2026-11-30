import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError, isAbortError } from '../api/api-client';
import { listPublishedEvents } from '../api/events-api';
import type { CachedEventFeedInterface } from './interfaces/cached-event-feed.interface';
import type { EventFeedStateInterface } from './interfaces/event-feed-state.interface';

export const eventPageSize = 20;
export const maximumRankedResults = 100;
const cacheLifetimeMilliseconds = 60_000;

const feedCache = new Map<string, CachedEventFeedInterface>();

function readCachedFeed(query: string): CachedEventFeedInterface | null {
  const cached = feedCache.get(query);
  return cached && Date.now() - cached.storedAt < cacheLifetimeMilliseconds ? cached : null;
}

function hasMoreResults(query: string, pageLength: number, totalLoaded: number): boolean {
  return pageLength === eventPageSize && (!query || totalLoaded < maximumRankedResults);
}

function stateFromCache(query: string): EventFeedStateInterface {
  const cached = readCachedFeed(query);
  return {
    status: cached ? 'ready' : 'loading',
    events: cached?.events ?? [],
    hasMore: cached?.hasMore ?? false,
    resolvedQuery: query,
    isLoadingMore: false,
    error: null,
    loadMoreError: null,
  };
}

export function useEventFeed(query: string) {
  const [state, setState] = useState<EventFeedStateInterface>(() => stateFromCache(query));
  const [attempt, setAttempt] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const cached = readCachedFeed(query);
    if (cached) {
      setState(stateFromCache(query));
      return;
    }
    const controller = new AbortController();
    setState((current) => ({ ...current, status: 'loading', error: null, loadMoreError: null }));
    listPublishedEvents({
      query: query || undefined,
      limit: eventPageSize,
      offset: 0,
      signal: controller.signal,
    })
      .then((events) => {
        const hasMore = hasMoreResults(query, events.length, events.length);
        feedCache.set(query, { events, hasMore, storedAt: Date.now() });
        setState({
          status: 'ready',
          events,
          hasMore,
          resolvedQuery: query,
          isLoadingMore: false,
          error: null,
          loadMoreError: null,
        });
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) {
          return;
        }
        setState((current) => ({
          ...current,
          status: 'error',
          events: [],
          resolvedQuery: query,
          error: describeError(error),
        }));
      });
    return () => controller.abort();
  }, [query, attempt]);

  const loadMore = useCallback(async () => {
    const current = stateRef.current;
    if (current.isLoadingMore || !current.hasMore || current.resolvedQuery !== query) {
      return;
    }
    setState((latest) => ({ ...latest, isLoadingMore: true, loadMoreError: null }));
    try {
      const page = await listPublishedEvents({
        query: query || undefined,
        limit: eventPageSize,
        offset: current.events.length,
      });
      const knownIds = new Set(current.events.map((event) => event.id));
      const events = [...current.events, ...page.filter((event) => !knownIds.has(event.id))];
      const hasMore = hasMoreResults(query, page.length, events.length);
      feedCache.set(query, { events, hasMore, storedAt: Date.now() });
      setState((latest) =>
        latest.resolvedQuery === query
          ? { ...latest, events, hasMore, isLoadingMore: false }
          : latest,
      );
    } catch (error) {
      setState((latest) => ({ ...latest, isLoadingMore: false, loadMoreError: describeError(error) }));
    }
  }, [query]);

  const retry = useCallback(() => {
    feedCache.delete(query);
    setAttempt((count) => count + 1);
  }, [query]);

  return { ...state, loadMore, retry };
}
