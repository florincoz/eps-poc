import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Link, navigateTo, useLocationPath } from './router';

describe('router', () => {
  it('updates subscribers when navigating', () => {
    const { result } = renderHook(() => useLocationPath());
    expect(result.current).toBe('/');
    act(() => navigateTo('/events/abc?from=search'));
    expect(result.current).toBe('/events/abc?from=search');
  });

  it('handles plain link clicks in the app but leaves modified clicks to the browser', () => {
    const handledByApp: boolean[] = [];
    // Runs after React's handler: records whether the app took over, then stops jsdom from navigating.
    const recordClick = (event: Event) => {
      handledByApp.push(event.defaultPrevented);
      event.preventDefault();
    };
    document.addEventListener('click', recordClick);
    render(<Link to="/account">My events</Link>);
    const link = screen.getByRole('link', { name: 'My events' });
    fireEvent.click(link, { ctrlKey: true });
    expect(window.location.pathname).toBe('/');
    fireEvent.click(link);
    expect(window.location.pathname).toBe('/account');
    expect(handledByApp).toEqual([false, true]);
    document.removeEventListener('click', recordClick);
  });
});
