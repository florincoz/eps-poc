import { LockIcon, TicketIcon, UserIcon } from '../../components/Icons';
import { initialsOf } from '../../components/SiteHeader';
import { EmptyState } from '../../components/StateViews';
import { Link, useLocationPath } from '../../router/router';
import { useSession } from '../../session/SessionProvider';
import { formatMemberSince } from '../../utils/event-dates';
import { AssignedEventsSection } from './AssignedEventsSection';
import { ProfileSection } from './ProfileSection';
import { SecuritySection } from './SecuritySection';
import './account.css';

const accountSections = [
  { id: 'events', label: 'My events', icon: <TicketIcon /> },
  { id: 'profile', label: 'Profile', icon: <UserIcon /> },
  { id: 'security', label: 'Security', icon: <LockIcon /> },
] as const;

export function AccountPage() {
  const { session, requestSignIn } = useSession();
  const path = useLocationPath();
  const requestedSection = new URLSearchParams(path.split('?')[1] ?? '').get('section');
  const section = accountSections.some((item) => item.id === requestedSection) ? requestedSection : 'events';

  if (!session) {
    return (
      <div className="page-state">
        <EmptyState
          icon={<LockIcon />}
          title="Sign in to see your events"
          actions={
            <button type="button" className="button button--primary" onClick={() => requestSignIn()}>
              Sign in
            </button>
          }
        >
          <p>Your reserved spots, events and profile live here once you are signed in.</p>
        </EmptyState>
      </div>
    );
  }

  const { profile } = session;

  return (
    <div className="account-page">
      <header className="account-hero">
        <div className="account-hero__glow" aria-hidden="true" />
        <span className="avatar avatar--large">{initialsOf(profile.displayName)}</span>
        <div>
          <p className="eyebrow">Your account</p>
          <h1 className="display display--section">{profile.displayName}</h1>
          <p className="muted">
            {profile.email} · Member since {formatMemberSince(profile.createdAt)}
          </p>
        </div>
      </header>

      <nav className="account-tabs" aria-label="Account sections">
        {accountSections.map((item) => (
          <Link
            key={item.id}
            to={item.id === 'events' ? '/account' : `/account?section=${item.id}`}
            className={`account-tabs__item ${section === item.id ? 'is-active' : ''}`}
            aria-current={section === item.id ? 'page' : undefined}
          >
            {item.icon} {item.label}
          </Link>
        ))}
      </nav>

      <div className="account-content">
        {section === 'events' && <AssignedEventsSection accessToken={session.accessToken} />}
        {section === 'profile' && <ProfileSection key={profile.updatedAt} profile={profile} />}
        {section === 'security' && <SecuritySection />}
      </div>
    </div>
  );
}
