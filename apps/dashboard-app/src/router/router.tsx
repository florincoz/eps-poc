import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const locationChangeEvent = 'eventcore-dashboard:locationchange';

function subscribeToLocation(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(locationChangeEvent, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(locationChangeEvent, onChange);
  };
}

function readLocation() {
  return window.location.pathname + window.location.search;
}

export function useLocationPath(): string {
  return useSyncExternalStore(subscribeToLocation, readLocation);
}

export function navigateTo(path: string, options: { replace?: boolean; keepScroll?: boolean } = {}) {
  if (path === readLocation()) {
    return;
  }
  if (options.replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
  }
  window.dispatchEvent(new Event(locationChangeEvent));
  if (!options.keepScroll) {
    window.scrollTo({ top: 0 });
  }
}

export function Link({
  to,
  onClick,
  ...anchorProps
}: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    const opensElsewhere =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
    if (event.defaultPrevented || opensElsewhere) {
      return;
    }
    event.preventDefault();
    navigateTo(to);
  }

  return <a href={to} onClick={handleClick} {...anchorProps} />;
}
