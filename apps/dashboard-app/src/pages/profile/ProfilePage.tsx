import { useState, type FormEvent } from 'react';
import { describeError } from '../../api/api-client';
import { LogOutIcon, WarningIcon } from '../../components/Icons';
import { navigateTo } from '../../router/router';
import { useMerchantSession } from '../../session/MerchantSessionProvider';
import { useToast } from '../../toasts/ToastProvider';

export function ProfilePage() {
  const { session, saveDisplayName, signOut, handleProtectedError } = useMerchantSession();
  const showToast = useToast();
  const profile = session!.profile;
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasChanges = displayName.trim() !== profile.displayName && displayName.trim().length > 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await saveDisplayName(displayName.trim());
      showToast('Organizer profile updated.');
    } catch (saveError) {
      if (!handleProtectedError(saveError)) {
        setError(describeError(saveError));
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="page page--narrow">
      <header className="page__header">
        <div>
          <p className="eyebrow">Profile</p>
          <h1 className="display display--page">
            Your <em>organizer</em> identity
          </h1>
        </div>
      </header>

      <form className="form-card" onSubmit={handleSubmit}>
        <div className="field">
          <label className="field__label" htmlFor="profile-name">
            Organizer name
          </label>
          <input id="profile-name" className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={200} required />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="profile-email">
            Email
          </label>
          <input id="profile-email" className="input" value={profile.email} disabled readOnly />
        </div>
        {error && (
          <p className="form-error" role="alert">
            <WarningIcon /> {error}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="button button--primary" disabled={!hasChanges || isSaving}>
            {isSaving ? <span className="spinner spinner--dark" /> : 'Save changes'}
          </button>
        </div>
      </form>

      <div className="form-card form-card--danger">
        <h2 className="panel-title">Sign out</h2>
        <p className="muted">Signing out ends every active organizer session for this account.</p>
        <div className="form-actions">
          <button
            type="button"
            className="button button--danger"
            onClick={async () => {
              await signOut();
              showToast('You are signed out on every device.', 'info');
              navigateTo('/');
            }}
          >
            <LogOutIcon /> Sign out everywhere
          </button>
        </div>
      </div>
    </div>
  );
}
