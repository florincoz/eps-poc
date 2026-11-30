import type { ReactNode } from 'react';
import { Link, navigateTo, useLocationPath } from '../router/router';
import { useMerchantSession } from '../session/MerchantSessionProvider';
import { useToast } from '../toasts/ToastProvider';
import { ArrowUpRightIcon, ChartIcon, GridIcon, LogOutIcon, PlusIcon, UserIcon } from './Icons';
import { BrandMark } from './BrandMark';

const customerAppUrl = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173';

function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join('') || '✦'
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { session, signOut } = useMerchantSession();
  const showToast = useToast();
  const path = useLocationPath().split('?')[0];

  const navigation = [
    {
      to: '/',
      label: 'Events',
      icon: <GridIcon />,
      isActive: path === '/' || (path.startsWith('/events/') && path !== '/events/new' && !path.endsWith('/analytics')),
    },
    { to: '/events/new', label: 'New event', icon: <PlusIcon />, isActive: path === '/events/new' },
    {
      to: '/analytics',
      label: 'Analytics',
      icon: <ChartIcon />,
      isActive: path === '/analytics' || path.endsWith('/analytics'),
    },
    { to: '/profile', label: 'Profile', icon: <UserIcon />, isActive: path === '/profile' },
  ];

  async function handleSignOut() {
    await signOut();
    showToast('You are signed out on every device.', 'info');
    navigateTo('/');
  }

  return (
    <div className="shell">
      <aside className="shell__sidebar">
        <Link to="/" className="shell__brand">
          <BrandMark />
          <span className="shell__product">Organizers</span>
        </Link>
        <nav className="shell__nav" aria-label="Dashboard">
          {navigation.map((item) => (
            <Link key={item.to} to={item.to} className={`shell__nav-item ${item.isActive ? 'is-active' : ''}`} aria-current={item.isActive ? 'page' : undefined}>
              {item.icon} {item.label}
            </Link>
          ))}
          <a className="shell__nav-item" href={customerAppUrl} target="_blank" rel="noreferrer">
            <ArrowUpRightIcon /> View guest site
          </a>
        </nav>
        {session && (
          <div className="shell__account">
            <span className="avatar">{initialsOf(session.profile.displayName)}</span>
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
