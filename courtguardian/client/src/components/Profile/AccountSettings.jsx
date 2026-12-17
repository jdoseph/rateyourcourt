import React, { useState } from 'react';
import ConfirmationModal from './ConfirmationModal';
import { apiFetch, setToken } from '../../api';
import { useToast } from '../../context/ToastContext';
import './Profile.css';

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function AccountSettings({ user, onUserUpdate, onLogout }) {
  const { showSuccess, showError } = useToast();
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordError, setPasswordError] = useState(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [showReviews, setShowReviews] = useState(user.privacy_settings?.showReviews ?? true);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handlePasswordChange = (e) => setPasswords((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    try {
      const result = await apiFetch('/users/password', {
        method: 'PUT',
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      });
      // The change revokes every older token, so keep the session alive with the new one.
      if (result.token) setToken(result.token);
      setPasswords(EMPTY_PASSWORDS);
      showSuccess('Password updated.');
    } catch (err) {
      setPasswordError(err.status === 400 ? err.message : 'Could not update your password. Please try again.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handlePrivacySave = async () => {
    setSavingPrivacy(true);
    try {
      const result = await apiFetch('/users/privacy-settings', { method: 'PUT', body: { showReviews } });
      onUserUpdate(result.user);
      showSuccess('Privacy settings saved.');
    } catch {
      showError('Could not save privacy settings. Please try again.');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await apiFetch('/users/account', { method: 'DELETE' });
      showSuccess('Your account was deleted.');
      onLogout();
    } catch {
      showError('Could not delete your account. Please try again.');
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="pf-section-head">
        <h2 className="pf-section-title">Account settings</h2>
      </div>

      <section className="pf-subsection" aria-labelledby="pf-password-title">
        <h3 id="pf-password-title" className="pf-subsection__title">Change password</h3>
        <form className="pf-form" onSubmit={handlePasswordSubmit}>
          {passwordError && <p className="pf-alert" role="alert">{passwordError}</p>}
          <div className="ryc-field">
            <label className="ryc-label" htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              type="password"
              name="currentPassword"
              className="ryc-input"
              value={passwords.currentPassword}
              onChange={handlePasswordChange}
              autoComplete="current-password"
              required
            />
          </div>
          <div className="pf-row">
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                name="newPassword"
                className="ryc-input"
                value={passwords.newPassword}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                minLength={8}
                required
                aria-describedby="new-password-help"
              />
              <span id="new-password-help" className="ryc-field__help">At least 8 characters, with upper and lower case letters and a number.</span>
            </div>
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                name="confirmPassword"
                className="ryc-input"
                value={passwords.confirmPassword}
                onChange={handlePasswordChange}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>
          </div>
          <div className="pf-actions">
            <button type="submit" className="ryc-btn ryc-btn--primary" disabled={savingPassword}>
              {savingPassword ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
        <p className="pf-help">Signed up with Google? Your account has no password to change.</p>
      </section>

      <section className="pf-subsection" aria-labelledby="pf-privacy-title">
        <h3 id="pf-privacy-title" className="pf-subsection__title">Privacy</h3>
        <label className="pf-check" htmlFor="privacy-show-reviews">
          <input
            id="privacy-show-reviews"
            type="checkbox"
            checked={showReviews}
            onChange={(e) => setShowReviews(e.target.checked)}
          />
          Show my avatar and name on my reviews and photos
        </label>
        <div className="pf-actions">
          <button type="button" className="ryc-btn ryc-btn--primary" onClick={handlePrivacySave} disabled={savingPrivacy}>
            {savingPrivacy ? 'Saving…' : 'Save privacy settings'}
          </button>
        </div>
      </section>

      <section className="pf-subsection" aria-labelledby="pf-danger-title">
        <h3 id="pf-danger-title" className="pf-subsection__title">Delete account</h3>
        <p className="pf-help">This can't be undone. Your reviews, photos and saved courts are permanently deleted.</p>
        <div className="pf-actions">
          <button type="button" className="ryc-btn ryc-btn--danger" onClick={() => setShowDeleteModal(true)} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </section>

      <ConfirmationModal
        show={showDeleteModal}
        onHide={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteAccount}
        title="Delete account"
        message="Are you sure you want to delete your account? This can't be undone and all your data will be permanently removed."
        confirmText="Delete account"
        type="danger"
      />
    </div>
  );
}
