import { lazy, Suspense } from 'react';
import { AppShell } from './components/AppShell';
import { EmptyState } from './components/StateViews';
import { EventReviewPage } from './pages/event-review/EventReviewPage';
import { PaymentProvidersPage } from './pages/payment-providers/PaymentProvidersPage';
import { QueuePage } from './pages/queue/QueuePage';
import { ResaleFeesPage } from './pages/resale-fees/ResaleFeesPage';
import { Link, useLocationPath } from './router/router';
import { AuthScreen } from './session/AuthScreen';
import { OfficeSessionProvider, useOfficeSession } from './session/OfficeSessionProvider';
import { ToastProvider } from './toasts/ToastProvider';

const AnalyticsPage = lazy(() =>
  import('./pages/analytics/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })),
);
const EventAnalyticsPage = lazy(() =>
  import('./pages/event-analytics/EventAnalyticsPage').then((module) => ({ default: module.EventAnalyticsPage })),
);
const MissionControlPage = lazy(() =>
  import('./pages/mission-control/MissionControlPage').then((module) => ({ default: module.MissionControlPage })),
);

function AnalyticsLoading() {
  return <div className="page" aria-busy="true" />;
}

function CurrentPage() {
  const pathname = useLocationPath().split('?')[0];
  if (pathname === '/') {
    return <QueuePage />;
  }
  if (pathname === '/analytics') {
    return (
      <Suspense fallback={<AnalyticsLoading />}>
        <AnalyticsPage />
      </Suspense>
    );
  }
  if (pathname === '/payment-providers') {
    return <PaymentProvidersPage />;
  }
  if (pathname === '/mission-control') {
    return (
      <Suspense fallback={<AnalyticsLoading />}>
        <MissionControlPage />
      </Suspense>
    );
  }
  if (pathname === '/resale-fees') {
    return <ResaleFeesPage />;
  }
  const analyticsMatch = /^\/events\/([^/]+)\/analytics$/.exec(pathname);
  if (analyticsMatch) {
    return (
      <Suspense fallback={<AnalyticsLoading />}>
        <EventAnalyticsPage key={analyticsMatch[1]} eventId={decodeURIComponent(analyticsMatch[1])} />
      </Suspense>
    );
  }
  const detailMatch = /^\/events\/([^/]+)$/.exec(pathname);
  if (detailMatch) {
    return <EventReviewPage key={detailMatch[1]} eventId={decodeURIComponent(detailMatch[1])} />;
  }
  return (
    <div className="page">
      <EmptyState
        title="Page not found"
        actions={
          <Link to="/" className="button button--primary">
            Back to the queue
          </Link>
        }
      />
    </div>
  );
}

function OfficeRoot() {
  const { session } = useOfficeSession();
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
      <OfficeSessionProvider>
        <OfficeRoot />
      </OfficeSessionProvider>
    </ToastProvider>
  );
}
