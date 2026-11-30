import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { listPublishedEvents } from '../api/events-api';
import { eventSummary } from '../test-support/event-fixture';
import { eventPageSize, useEventFeed } from './useEventFeed';

vi.mock('../api/events-api', () => ({ listPublishedEvents: vi.fn() }));

const listEvents = vi.mocked(listPublishedEvents);

function page(prefix: string, count: number) {
  return Array.from({ length: count }, (_, index) => eventSummary({ id: `${prefix}-${index}`, name: `${prefix} ${index}` }));
}

describe('useEventFeed', () => {
  it('loads the first page and reports when more results exist', async () => {
    listEvents.mockResolvedValueOnce(page('jazz', eventPageSize));
    const { result } = renderHook(() => useEventFeed('jazz night'));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.events).toHaveLength(eventPageSize);
    expect(result.current.hasMore).toBe(true);
    expect(listEvents).toHaveBeenCalledWith(expect.objectContaining({ query: 'jazz night', limit: 20, offset: 0 }));
  });

  it('appends the next page and stops at the end', async () => {
    listEvents.mockResolvedValueOnce(page('wine', eventPageSize)).mockResolvedValueOnce(page('wine-more', 3));
    const { result } = renderHook(() => useEventFeed('wine tasting'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(() => result.current.loadMore());
    expect(result.current.events).toHaveLength(eventPageSize + 3);
    expect(result.current.hasMore).toBe(false);
    expect(listEvents).toHaveBeenLastCalledWith(expect.objectContaining({ offset: eventPageSize }));
  });

  it('serves a repeated query from the cache', async () => {
    listEvents.mockResolvedValueOnce(page('kids', 2));
    const first = renderHook(() => useEventFeed('kids outdoors'));
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    const second = renderHook(() => useEventFeed('kids outdoors'));
    expect(second.result.current.status).toBe('ready');
    expect(listEvents).toHaveBeenCalledTimes(1);
  });

  it('shows an error state and can retry', async () => {
    listEvents.mockRejectedValueOnce(new Error('Catalog unavailable')).mockResolvedValueOnce(page('retry', 1));
    const { result } = renderHook(() => useEventFeed('retry search'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('Catalog unavailable');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.events).toHaveLength(1);
  });
});
