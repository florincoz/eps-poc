import { platformName } from '../brand';
import type { ReactNode } from 'react';
import { Link, navigateTo, useLocationPath } from '../router/router';
import { useOfficeSession } from '../session/OfficeSessionProvider';
import { useToast } from '../toasts/ToastProvider';
import { ArrowUpRightIcon, ChartIcon, GridIcon, InboxIcon, LogOutIcon, ShieldIcon } from './Icons';
import { BrandMark } from './BrandMark';

const customerAppUrl = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173';

export function AppShell({ children }: { children: ReactNode }) {
  const { session, signOut } = useOfficeSession();
  const showToast = useToast();
  const location = useLocationPath();
  const status = new URLSearchParams(location.split('?')[1] ?? '').get('status');
  const pathname = location.split('?')[0];
  const isQueue = pathname === '/' && (status === null || status === 'pending');

  async function handleSignOut() {
    await signOut();
    showToast(`You are signed out of ${platformName} Office.`, 'info');
    navigateTo('/');
  }

  return (
    <div className="shell">
      <aside className="shell__sidebar">
        <Link to="/" className="shell__brand">
          <BrandMark />
          <span className="shell__product">Office</span>
        </Link>
        <nav className="shell__nav" aria-label="Office">
          <Link to="/" className={`shell__nav-item ${isQueue ? 'is-active' : ''}`} aria-current={isQueue ? 'page' : undefined}>
            <InboxIcon /> Review queue
          </Link>
          <Link to="/?status=all" className={`shell__nav-item ${pathname === '/' && !isQueue ? 'is-active' : ''}`}>
            <GridIcon /> All events
          </Link>
          <Link
            to="/analytics"
            className={`shell__nav-item ${pathname === '/analytics' || pathname.endsWith('/analytics') ? 'is-active' : ''}`}
          >
            <ChartIcon /> Analytics
          </Link>
          <Link to="/mission-control" className={`shell__nav-item ${pathname === '/mission-control' ? 'is-active' : ''}`}
            aria-current={pathname === '/mission-control' ? 'page' : undefined}>
            <ShieldIcon /> Mission Control
          </Link>
          <Link to="/payment-providers" className={`shell__nav-item ${pathname === '/payment-providers' ? 'is-active' : ''}`}
            aria-current={pathname === '/payment-providers' ? 'page' : undefined}>
            <GridIcon /> Payment providers
          </Link>
          <Link to="/resale-fees" className={`shell__nav-item ${pathname === '/resale-fees' ? 'is-active' : ''}`}
            aria-current={pathname === '/resale-fees' ? 'page' : undefined}>
            <GridIcon /> Resale fees
          </Link>
          <a className="shell__nav-item" href={customerAppUrl} target="_blank" rel="noreferrer">
            <ArrowUpRightIcon /> Guest site
          </a>
        </nav>
        {session && (
          <div className="shell__account">
            <span className="avatar">{session.profile.displayName.charAt(0).toUpperCase() || 'O'}</span>
            <div className="shell__account-text">
              <strong>{session.profile.displayName}</strong>
              <span>{session.profile.email}</span>
            </div>
            <button type="button" className="icon-button" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
              <LogOutIcon />
            </button>
          </div>
        )}
      </aside>
      <main className="shell__main" id="main">
        {children}
      </main>
    </div>
  );
}
