import { platformName } from '../brand';
import { useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../api/api-client';
import { ArrowRightIcon, ShieldIcon, WarningIcon } from '../components/Icons';
import { BrandMark } from '../components/BrandMark';
import { PasswordField } from '../components/PasswordField';
import { useOfficeSession } from './OfficeSessionProvider';

export function AuthScreen() {
  const { signIn } = useOfficeSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError && submitError.status === 401
          ? 'That email and password do not match an office account.'
          : describeError(submitError),
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-screen">
      <section className="auth-screen__story" aria-hidden="true">
        <div className="auth-screen__orb" />
        <BrandMark />
        <div className="auth-screen__copy">
          <p className="eyebrow">{platformName} Office</p>
          <h1 className="display display--hero-small">
            Keep the sky <em>clear and trustworthy.</em>
          </h1>
          <p className="muted">
            Review what organizers submit, approve events for guests, and remove anything that does
            not belong.
          </p>
        </div>
        <div className="search-preview">
          <p className="search-preview__query">
            <ShieldIcon /> Moderation queue
          </p>
          <div className="search-preview__match">
            <span className="search-preview__rank">Pending</span>
            <strong>New organizer event</strong>
            <span>Approve to publish it in smart search</span>
          </div>
        </div>
      </section>

      <section className="auth-screen__form-wrap">
        <form className="auth-card" onSubmit={handleSubmit}>
          <div>
            <h2 className="auth-card__title">Office sign in</h2>
            <p className="muted">Office accounts are created by an administrator.</p>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="office-email">
              Email
            </label>
            <input id="office-email" className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required autoComplete="username" />
          </div>
          <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
          {error && (
            <p className="form-error" role="alert">
              <WarningIcon /> {error}
            </p>
          )}
          <button type="submit" className="button button--primary button--large button--block" disabled={isSubmitting}>
            {isSubmitting ? <span className="spinner spinner--dark" /> : <>Sign in <ArrowRightIcon /></>}
          </button>
        </form>
      </section>
    </div>
  );
}
