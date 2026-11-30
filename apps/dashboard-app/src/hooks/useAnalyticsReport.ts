import { useEffect, useState } from 'react';
import { ApiError, describeError } from '../api/api-client';
import { useMerchantSession } from '../session/MerchantSessionProvider';

const cacheLifetimeMilliseconds = 60_000;
const reportCache = new Map<string, { promise: Promise<unknown>; storedAt: number }>();

function cachedReport<T>(key: string, loadReport: () => Promise<T>): Promise<T> {
  const cached = reportCache.get(key);
  if (cached && Date.now() - cached.storedAt < cacheLifetimeMilliseconds) {
    return cached.promise as Promise<T>;
  }
  const promise = loadReport();
  reportCache.set(key, { promise, storedAt: Date.now() });
  promise.catch(() => reportCache.delete(key));
  return promise;
}

export function useAnalyticsReport<T>(
  reportName: string,
  loadReport: (accessToken: string) => Promise<T>,
  dependencies: readonly unknown[],
) {
  const { session, handleProtectedError } = useMerchantSession();
  const accessToken = session?.accessToken ?? '';
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<{ message: string; status: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const cacheKey = JSON.stringify([reportName, accessToken, ...dependencies]);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError(null);
    cachedReport(cacheKey, () => loadReport(accessToken))
      .then((report) => {
        if (isCurrent) {
          setData(report);
          setIsLoading(false);
        }
      })
      .catch((loadError: unknown) => {
        if (!isCurrent || handleProtectedError(loadError)) {
          return;
        }
        setError({
          message: describeError(loadError),
          status: loadError instanceof ApiError ? loadError.status : 0,
        });
        setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
    // The cache key already captures the report name, token and caller dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, attempt]);

  return {
    data,
    error,
    isLoading,
    reload: () => {
      reportCache.delete(cacheKey);
      setAttempt((count) => count + 1);
    },
  };
}
