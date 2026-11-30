import { lazy, Suspense } from 'react';
import { AppShell } from './components/AppShell';
import { EmptyState } from './components/StateViews';
import { EventDetailPage } from './pages/event-detail/EventDetailPage';
import { EventFormPage } from './pages/event-form/EventFormPage';
import { EventsPage } from './pages/events/EventsPage';
import { ProfilePage } from './pages/profile/ProfilePage';
import { Link, useLocationPath } from './router/router';
import { AuthScreen } from './session/AuthScreen';
import { MerchantSessionProvider, useMerchantSession } from './session/MerchantSessionProvider';
import { ToastProvider } from './toasts/ToastProvider';

const AnalyticsPage = lazy(() =>
  import('./pages/analytics/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })),
);
const EventAnalyticsPage = lazy(() =>
  import('./pages/event-analytics/EventAnalyticsPage').then((module) => ({ default: module.EventAnalyticsPage })),
);

function AnalyticsLoading() {
  return <div className="page" aria-busy="true" />;
}

function CurrentPage() {
  const pathname = useLocationPath().split('?')[0];
  if (pathname === '/') {
    return <EventsPage />;
  }
  if (pathname === '/events/new') {
    return <EventFormPage />;
  }
  if (pathname === '/profile') {
    return <ProfilePage />;
  }
  if (pathname === '/analytics') {
    return (
      <Suspense fallback={<AnalyticsLoading />}>
        <AnalyticsPage />
      </Suspense>
    );
  }
  const analyticsMatch = /^\/events\/([^/]+)\/analytics$/.exec(pathname);
  if (analyticsMatch) {
    return (
      <Suspense fallback={<AnalyticsLoading />}>
        <EventAnalyticsPage key={analyticsMatch[1]} eventId={decodeURIComponent(analyticsMatch[1])} />
      </Suspense>
    );
  }
  const editMatch = /^\/events\/([^/]+)\/edit$/.exec(pathname);
  if (editMatch) {
    return <EventFormPage key={editMatch[1]} eventId={decodeURIComponent(editMatch[1])} />;
  }
  const detailMatch = /^\/events\/([^/]+)$/.exec(pathname);
  if (detailMatch) {
    return <EventDetailPage key={detailMatch[1]} eventId={decodeURIComponent(detailMatch[1])} />;
  }
  return (
    <div className="page">
      <EmptyState
        title="Page not found"
        actions={
          <Link to="/" className="button button--primary">
            Back to events
          </Link>
        }
      />
    </div>
  );
}

function DashboardRoot() {
  const { session } = useMerchantSession();
  if (!session) {
    return <AuthScreen />;
  }
  return (
    <AppShell>
      <CurrentPage />
    </AppShell>
  );
}

export function App() {
  return (
    <ToastProvider>
      <MerchantSessionProvider>
        <DashboardRoot />
      </MerchantSessionProvider>
    </ToastProvider>
  );
}
