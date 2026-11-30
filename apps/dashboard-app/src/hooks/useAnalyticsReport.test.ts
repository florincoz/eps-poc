import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-client';
import { useMerchantSession } from '../session/MerchantSessionProvider';
import { useAnalyticsReport } from './useAnalyticsReport';

vi.mock('../session/MerchantSessionProvider', () => ({ useMerchantSession: vi.fn() }));

beforeEach(() => {
  vi.mocked(useMerchantSession).mockReturnValue({
    session: { accessToken: 'organizer-token' },
    handleProtectedError: vi.fn().mockReturnValue(false),
  } as never);
});

describe('useAnalyticsReport', () => {
  it('loads a report with the organizer token', async () => {
    const loadReport = vi.fn().mockResolvedValue({ total: 7 });
    const { result } = renderHook(() => useAnalyticsReport('overview', loadReport, ['first-range']));
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual({ total: 7 }));
    expect(loadReport).toHaveBeenCalledWith('organizer-token');
  });

  it('shares one request between components asking for the same report', async () => {
    const loadReport = vi.fn().mockResolvedValue({ total: 3 });
    const first = renderHook(() => useAnalyticsReport('overview', loadReport, ['shared-range']));
    const second = renderHook(() => useAnalyticsReport('overview', loadReport, ['shared-range']));
    await waitFor(() => expect(second.result.current.data).toEqual({ total: 3 }));
    expect(first.result.current.data).toEqual({ total: 3 });
    expect(loadReport).toHaveBeenCalledTimes(1);
  });

  it('reports errors with their status and reloads on demand', async () => {
    const loadReport = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(503, 'Analytics is warming up'))
      .mockResolvedValueOnce({ total: 1 });
    const { result } = renderHook(() => useAnalyticsReport('trends', loadReport, ['error-range']));
    await waitFor(() => expect(result.current.error).toEqual({ message: 'Analytics is warming up', status: 503 }));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toEqual({ total: 1 }));
    expect(loadReport).toHaveBeenCalledTimes(2);
  });
});
