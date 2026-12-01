import { platformName } from '../brand';
import { useEffect, useRef, useState } from 'react';
import { Link, navigateTo, useLocationPath } from '../router/router';
import { useSession } from '../session/SessionProvider';
import { useToast } from '../toasts/ToastProvider';
import { ChevronDownIcon, LogOutIcon, TicketIcon, UserIcon } from './Icons';
import { BrandMark } from './BrandMark';

export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
  return letters || '✦';
}

export function SiteHeader() {
  const { session, requestSignIn, signOut } = useSession();
  const showToast = useToast();
  const path = useLocationPath();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateScrolled = () => setIsScrolled(window.scrollY > 12);
    updateScrolled();
    window.addEventListener('scroll', updateScrolled, { passive: true });
    return () => window.removeEventListener('scroll', updateScrolled);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }
    function closeOnOutsideClick(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsMenuOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isMenuOpen]);

  useEffect(() => setIsMenuOpen(false), [path]);

  async function handleSignOut() {
    setIsMenuOpen(false);
    await signOut();
    showToast('You are signed out on every device.', 'info');
    navigateTo('/');
  }

  const isOnDiscover = path === '/' || path.startsWith('/?');
  const isOnResale = path.split('?')[0] === '/resale';

  return (
    <header className={`site-header ${isScrolled ? 'is-scrolled' : ''}`}>
      <div className="site-header__inner">
        <Link to="/" className="site-header__brand" aria-label={`${platformName} home`}>
          <BrandMark />
        </Link>

        <nav className="site-header__nav" aria-label="Main">
          <Link to="/" className={`nav-link nav-link--desktop ${isOnDiscover ? 'is-active' : ''}`}>
            Discover
          </Link>
          <Link to="/resale" className={`nav-link ${isOnResale ? 'is-active' : ''}`} aria-current={isOnResale ? 'page' : undefined}>
            Resale
          </Link>
          {session && (
            <Link to="/account" className={`nav-link nav-link--desktop ${path.startsWith('/account') ? 'is-active' : ''}`}>
              My events
            </Link>
          )}
        </nav>

        <div className="site-header__actions">
          {session ? (
            <div className="account-menu" ref={menuRef}>
              <button
                type="button"
                className="account-menu__trigger"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                onClick={() => setIsMenuOpen((open) => !open)}
              >
                <span className="avatar avatar--small">{initialsOf(session.profile.displayName)}</span>
                <span className="account-menu__name">{session.profile.displayName}</span>
                <ChevronDownIcon />
              </button>
              {isMenuOpen && (
                <div className="account-menu__panel" role="menu">
                  <div className="account-menu__identity">
                    <strong>{session.profile.displayName}</strong>
                    <span>{session.profile.email}</span>
                  </div>
                  <Link to="/account" role="menuitem" className="account-menu__item">
                    <TicketIcon /> My events
                  </Link>
                  <Link to="/tickets" role="menuitem" className="account-menu__item">
                    <TicketIcon /> My tickets
                  </Link>
                  <Link to="/account?section=profile" role="menuitem" className="account-menu__item">
                    <UserIcon /> Account settings
                  </Link>
                  <button type="button" role="menuitem" className="account-menu__item" onClick={handleSignOut}>
                    <LogOutIcon /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <button type="button" className="button button--quiet" onClick={() => requestSignIn()}>
                Sign in
              </button>
              <button
                type="button"
                className="button button--light"
                onClick={() => requestSignIn({ initialMode: 'register' })}
              >
                Join {platformName}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
