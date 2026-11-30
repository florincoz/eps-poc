import { platformName, poweredFestivals } from '../brand';
import { useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../api/api-client';
import { ArrowRightIcon, SparkleIcon, WarningIcon } from '../components/Icons';
import { BrandMark } from '../components/BrandMark';
import { minimumPasswordLength, PasswordField } from '../components/PasswordField';
import { useMerchantSession } from './MerchantSessionProvider';

type AuthMode = 'sign-in' | 'register';

function describeAuthError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'That email and password do not match an organizer account.';
    if (error.status === 409) return 'An organizer account already uses that email address.';
    if (error.status === 503) return 'Accounts are temporarily unavailable. Please try again soon.';
  }
  return describeError(error);
}

export function AuthScreen() {
  const { signIn, register } = useMerchantSession();
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRegistering = mode === 'register';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (isRegistering && password.length < minimumPasswordLength) {
      setError(`Use at least ${minimumPasswordLength} characters for your password.`);
      return;
    }
    setIsSubmitting(true);
    try {
      if (isRegistering) {
        await register(email.trim(), password, displayName.trim());
      } else {
        await signIn(email.trim(), password);
      }
    } catch (submitError) {
      setError(describeAuthError(submitError));
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-screen">
      <section className="auth-screen__story" aria-hidden="true">
        <div className="auth-screen__orb" />
        <BrandMark />
        <div className="auth-screen__copy">
          <p className="eyebrow">{platformName} for organizers</p>
          <h1 className="display display--hero-small">
            The engine behind {poweredFestivals.join(' and ')}. <em>Now open to you.</em>
          </h1>
          <p className="muted">
            Publish once on the ticketing platform that runs {poweredFestivals.join(' and ')}. Guests describe the
            evening they want, and {platformName} matches your event by meaning.
          </p>
        </div>
        <div className="search-preview">
          <p className="search-preview__query">
            <SparkleIcon /> “somewhere cozy for live jazz this weekend”
          </p>
          <div className="search-preview__match">
            <span className="search-preview__rank">Top match</span>
            <strong>Your event</strong>
            <span>Matched by meaning · Ranked #1</span>
          </div>
        </div>
      </section>

      <section className="auth-screen__form-wrap">
        <form className="auth-card" onSubmit={handleSubmit}>
          <div className="segmented" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={!isRegistering} className={!isRegistering ? 'is-active' : ''} onClick={() => setMode('sign-in')}>
              Sign in
            </button>
            <button type="button" role="tab" aria-selected={isRegistering} className={isRegistering ? 'is-active' : ''} onClick={() => setMode('register')}>
              Create account
            </button>
            <span className="segmented__indicator" data-position={isRegistering ? 'end' : 'start'} />
          </div>
          <div>
            <h2 className="auth-card__title">{isRegistering ? 'Start hosting' : 'Organizer sign in'}</h2>
            <p className="muted">
              {isRegistering
                ? `Create an organizer account to publish events on ${platformName}.`
                : 'Manage your events, photos and guest lists.'}
            </p>
          </div>
          {isRegistering && (
            <div className="field">
              <label className="field__label" htmlFor="merchant-name">
                Organizer name
              </label>
              <input id="merchant-name" className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={200} required autoComplete="organization" />
            </div>
          )}
          <div className="field">
            <label className="field__label" htmlFor="merchant-email">
              Email
            </label>
            <input id="merchant-email" className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required autoComplete="email" />
          </div>
          <PasswordField label="Password" value={password} onChange={setPassword} autoComplete={isRegistering ? 'new-password' : 'current-password'} showStrength={isRegistering} />
          {error && (
            <p className="form-error" role="alert">
              <WarningIcon /> {error}
            </p>
          )}
          <button type="submit" className="button button--primary button--large button--block" disabled={isSubmitting}>
            {isSubmitting ? <span className="spinner spinner--dark" /> : <>{isRegistering ? 'Create organizer account' : 'Sign in'} <ArrowRightIcon /></>}
          </button>
        </form>
      </section>
    </div>
  );
}
