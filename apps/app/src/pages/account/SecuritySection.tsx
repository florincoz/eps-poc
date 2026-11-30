import { useState, type FormEvent } from 'react';
import { ApiError, describeError } from '../../api/api-client';
import { LogOutIcon, WarningIcon } from '../../components/Icons';
import { minimumPasswordLength, PasswordField } from '../../components/PasswordField';
import { navigateTo } from '../../router/router';
import { useSession } from '../../session/SessionProvider';
import { useToast } from '../../toasts/ToastProvider';

export function SecuritySection() {
  const { changePassword, signOut } = useSession();
  const showToast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (newPassword.length < minimumPasswordLength) {
      setError(`Use at least ${minimumPasswordLength} characters for your new password.`);
      return;
    }
    if (newPassword !== confirmation) {
      setError('The new passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Choose a password that is different from your current one.');
      return;
    }
    setIsSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      showToast('Password changed. Your other devices were signed out.');
    } catch (saveError) {
      setError(
        saveError instanceof ApiError && saveError.status === 401
          ? 'Your current password is not correct.'
          : describeError(saveError),
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    await signOut();
    showToast('You are signed out on every device.', 'info');
    navigateTo('/');
  }

  return (
    <div className="settings-stack">
      <form className="settings-card" onSubmit={handleSubmit}>
        <div className="settings-card__header">
          <h2 className="panel-title">Change password</h2>
          <p className="muted">Changing your password signs you out everywhere else. You stay signed in here.</p>
        </div>
        <PasswordField label="Current password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
        <PasswordField label="New password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" showStrength />
        <PasswordField
          label="Confirm new password"
          value={confirmation}
          onChange={setConfirmation}
          autoComplete="new-password"
          hint={confirmation && confirmation !== newPassword ? 'Passwords do not match yet.' : undefined}
        />
        {error && (
          <p className="form-error" role="alert">
            <WarningIcon /> {error}
          </p>
        )}
        <div className="settings-card__actions">
          <button type="submit" className="button button--primary" disabled={isSaving || !currentPassword || !newPassword}>
            {isSaving ? <span className="spinner spinner--dark" /> : 'Update password'}
          </button>
        </div>
      </form>

      <div className="settings-card settings-card--danger">
        <div className="settings-card__header">
          <h2 className="panel-title">Sign out</h2>
          <p className="muted">Signing out ends every active session for your account, on all devices.</p>
        </div>
        <div className="settings-card__actions">
          <button type="button" className="button button--danger" onClick={handleSignOut} disabled={isSigningOut}>
            <LogOutIcon /> Sign out everywhere
          </button>
        </div>
      </div>
    </div>
  );
}
