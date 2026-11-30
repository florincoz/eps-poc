import { platformName } from '../brand';
import { useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../api/api-client';
import { Dialog } from '../components/Dialog';
import { ArrowRightIcon, WarningIcon } from '../components/Icons';
import { BrandMark } from '../components/BrandMark';
import { minimumPasswordLength, PasswordField } from '../components/PasswordField';
import { EventPicker } from './EventPicker';
import type { SignInRequestInterface } from './interfaces/sign-in-request.interface';
import { useSession } from './SessionProvider';

type AuthMode = 'sign-in' | 'register';

function describeAuthError(error: unknown, mode: AuthMode): { message: string; suggestSignIn?: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return { message: 'That email and password do not match an account.' };
    }
    if (error.status === 409) {
      return { message: 'An account already uses that email address.', suggestSignIn: true };
    }
    if (error.status === 404 && mode === 'register') {
      return { message: 'That event is no longer available. Choose another one.' };
    }
    if (error.status === 503) {
      return { message: 'Accounts are temporarily unavailable. Please try again soon.' };
    }
  }
  return { message: describeError(error) };
}

export function AuthDialog({
  request,
  onClose,
  onSignedIn,
}: {
  request: SignInRequestInterface;
  onClose: () => void;
  onSignedIn: (displayName: string, isNewAccount: boolean) => void;
}) {
  const { signIn, register } = useSession();
  const [mode, setMode] = useState<AuthMode>(request.initialMode ?? 'sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [eventId, setEventId] = useState(request.eventId ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; suggestSignIn?: boolean } | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (mode === 'register' && !eventId) {
      setError({ message: 'Choose your first event to finish creating your account.' });
      return;
    }
    if (mode === 'register' && password.length < minimumPasswordLength) {
      setError({ message: `Use at least ${minimumPasswordLength} characters for your password.` });
      return;
    }
    setIsSubmitting(true);
    try {
      if (mode === 'sign-in') {
        const profile = await signIn(email.trim(), password);
        onSignedIn(profile.displayName, false);
      } else {
        const profile = await register({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
          eventId,
        });
        onSignedIn(profile.displayName, true);
      }
    } catch (submitError) {
      setError(describeAuthError(submitError, mode));
      setIsSubmitting(false);
    }
  }

  const isRegistering = mode === 'register';

  return (
    <Dialog label={isRegistering ? `Create your ${platformName} account` : `Sign in to ${platformName}`} onClose={onClose} className="auth-dialog">
      <aside className="auth-dialog__visual" aria-hidden="true">
        <div className="auth-dialog__orb" />
        <div className="auth-dialog__visual-copy">
          <BrandMark />
          <p className="auth-dialog__quote">
            Your next favorite night is <em>one description</em> away.
          </p>
        </div>
      </aside>

      <form className="auth-dialog__body" onSubmit={handleSubmit} noValidate={false}>
        <div className="segmented" role="tablist" aria-label="Account">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegistering}
            className={!isRegistering ? 'is-active' : ''}
            onClick={() => switchMode('sign-in')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegistering}
            className={isRegistering ? 'is-active' : ''}
            onClick={() => switchMode('register')}
          >
            Create account
          </button>
          <span className="segmented__indicator" data-position={isRegistering ? 'end' : 'start'} />
        </div>

        <header className="auth-dialog__header">
          <h2 className="auth-dialog__title">{isRegistering ? 'Join the guest list' : 'Welcome back'}</h2>
          <p className="auth-dialog__subtitle">
            {request.reason ??
              (isRegistering
                ? 'Create an account to reserve spots, like events, and keep your plans in one place.'
                : 'Sign in to reserve spots, like events, and see your plans.')}
          </p>
        </header>

        {isRegistering && (
          <div className="field">
            <label className="field__label" htmlFor="auth-display-name">
              Your name
            </label>
            <input
              id="auth-display-name"
              className="input"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              autoComplete="name"
              maxLength={200}
              required
            />
          </div>
        )}

        <div className="field">
          <label className="field__label" htmlFor="auth-email">
            Email
          </label>
          <input
            id="auth-email"
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={320}
            required
          />
        </div>

        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete={isRegistering ? 'new-password' : 'current-password'}
          showStrength={isRegistering}
        />

        {isRegistering && (
          <EventPicker
            selectedEventId={eventId}
            onSelect={setEventId}
            preselectedEventName={request.eventName}
          />
        )}

        {error && (
          <div className="form-error" role="alert">
            <WarningIcon />
            <span>
              {error.message}{' '}
              {error.suggestSignIn && (
                <button type="button" className="text-button" onClick={() => switchMode('sign-in')}>
                  Sign in instead
                </button>
              )}
            </span>
          </div>
        )}

        <button type="submit" className="button button--primary button--large button--block" disabled={isSubmitting}>
          {isSubmitting ? (
            <span className="spinner" aria-label="Working" />
          ) : (
            <>
              {isRegistering ? 'Create account' : 'Sign in'} <ArrowRightIcon />
            </>
          )}
        </button>

        <p className="auth-dialog__switch">
          {isRegistering ? 'Already have an account?' : `New to ${platformName}?`}{' '}
          <button type="button" className="text-button" onClick={() => switchMode(isRegistering ? 'sign-in' : 'register')}>
            {isRegistering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </form>
    </Dialog>
  );
}
