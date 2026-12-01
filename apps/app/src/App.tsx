import { lazy, Suspense } from 'react';
import { platformName } from './brand';
import { SearchIcon } from './components/Icons';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import { EmptyState } from './components/StateViews';
import { AccountPage } from './pages/account/AccountPage';
import { EventPage } from './pages/event/EventPage';
import { LandingPage } from './pages/landing/LandingPage';
import { ResaleMarketplacePage } from './pages/tickets/ResaleMarketplacePage';
import { TicketWalletPage } from './pages/tickets/TicketWalletPage';
import { Link, useLocationPath } from './router/router';
import { SessionProvider } from './session/SessionProvider';
import { ToastProvider } from './toasts/ToastProvider';

const NibiruTourPage = lazy(() => import('../../3d/nibiru/NibiruTourPage'));

function CurrentPage() {
  const path = useLocationPath();
  const pathname = path.split('?')[0];

  if (pathname === '/') {
    return <LandingPage />;
  }
  const eventMatch = /^\/events\/([^/]+)\/?$/.exec(pathname);
  if (eventMatch) {
    const eventId = decodeURIComponent(eventMatch[1]);
    return <EventPage key={eventId} eventId={eventId} />;
  }
  if (pathname === '/account') {
    return <AccountPage />;
  }
  if (pathname === '/tickets') return <TicketWalletPage />;
  if (pathname === '/resale') return <ResaleMarketplacePage eventId={new URLSearchParams(path.split('?')[1]).get('eventId') ?? undefined} />;
  return (
    <div className="page-state">
      <EmptyState
        icon={<SearchIcon />}
        title="This page drifted out of orbit"
        actions={
          <Link to="/" className="button button--primary">
            Back to discovery
          </Link>
        }
      >
        <p>The address does not match anything on {platformName}.</p>
      </EmptyState>
    </div>
  );
}

export function App() {
  const [pathname, search = ''] = useLocationPath().split('?');
  if (pathname === '/3d/nibiru' || pathname === '/3d/nibiru/') {
    return (
      <Suspense fallback={<main className="page-state" role="status">Loading the 3D tour…</main>}>
        <NibiruTourPage key={search} search={search} />
      </Suspense>
    );
  }
  return (
    <ToastProvider>
      <SessionProvider>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">
          <CurrentPage />
        </main>
        <SiteFooter />
      </SessionProvider>
    </ToastProvider>
  );
}
