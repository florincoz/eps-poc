import { useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import type { AccountProfileInterface } from '../../api/interfaces/account-profile.interface';
import { WarningIcon } from '../../components/Icons';
import { useSession } from '../../session/SessionProvider';
import { useToast } from '../../toasts/ToastProvider';

export function ProfileSection({ profile }: { profile: AccountProfileInterface }) {
  const { saveDisplayName, handleProtectedError } = useSession();
  const showToast = useToast();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmedName = displayName.trim();
  const hasChanges = trimmedName !== profile.displayName && trimmedName.length > 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!hasChanges) {
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await saveDisplayName(trimmedName);
      showToast('Your profile is updated.');
    } catch (saveError) {
      if (!handleProtectedError(saveError)) {
        setError(describeError(saveError));
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="settings-card" onSubmit={handleSubmit}>
      <div className="settings-card__header">
        <h2 className="panel-title">Profile</h2>
        <p className="muted">This is how organizers see you on their guest lists.</p>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="profile-display-name">
          Display name
        </label>
        <input
          id="profile-display-name"
          className="input"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={200}
          required
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="profile-email">
          Email
        </label>
        <input id="profile-email" className="input" value={profile.email} readOnly disabled />
        <p className="field__hint">Your email is used to sign in and cannot be changed here.</p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          <WarningIcon /> {error}
        </p>
      )}
      <div className="settings-card__actions">
        <button
          type="button"
          className="button button--quiet"
          onClick={() => setDisplayName(profile.displayName)}
          disabled={!hasChanges || isSaving}
        >
          Reset
        </button>
        <button type="submit" className="button button--primary" disabled={!hasChanges || isSaving}>
          {isSaving ? <span className="spinner spinner--dark" /> : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
