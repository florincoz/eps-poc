import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './useDebouncedValue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useDebouncedValue', () => {
  it('only updates after the delay', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 450), {
      initialProps: { value: 'ja' },
    });
    rerender({ value: 'jazz' });
    expect(result.current[0]).toBe('ja');
    act(() => vi.advanceTimersByTime(449));
    expect(result.current[0]).toBe('ja');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current[0]).toBe('jazz');
  });

  it('can be flushed immediately, optionally with a new value', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 450), {
      initialProps: { value: '' },
    });
    rerender({ value: 'rooftop' });
    act(() => result.current[1]());
    expect(result.current[0]).toBe('rooftop');
    act(() => result.current[1](''));
    expect(result.current[0]).toBe('');
  });
});
