import { useCallback, useEffect, useState } from 'react';

export function useDebouncedValue<T>(
  value: T,
  delayMilliseconds: number,
): [T, (nextValue?: T) => void] {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value), delayMilliseconds);
    return () => window.clearTimeout(timer);
  }, [value, delayMilliseconds]);

  const flush = useCallback(
    (nextValue?: T) => setDebouncedValue(nextValue === undefined ? value : nextValue),
    [value],
  );

  return [debouncedValue, flush];
}
