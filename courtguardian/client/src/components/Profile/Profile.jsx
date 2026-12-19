import React, { useState } from 'react';
import AvatarColorPicker from './AvatarColorPicker';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import './Profile.css';

export default function Profile({ user, onUserUpdate, onLogout }) {
  const { showSuccess, showError } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState(user.username);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const startEditing = () => {
    setUsername(user.username);
    setError(null);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = username.trim();
    if (next === user.username) {
      setIsEditing(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await apiFetch('/users/profile', { method: 'PUT', body: { username: next } });
      onUserUpdate(result.user);
      setIsEditing(false);
      showSuccess('Username updated.');
    } catch (err) {
      // 400 (invalid) and 409 (taken) carry a message meant for the user.
      if (err.status === 400 || err.status === 409) setError(err.message);
      else showError('Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarColorChange = async (colors) => {
    try {
      const result = await apiFetch('/users/avatar-colors', { method: 'PUT', body: colors });
      onUserUpdate(result.user);
      showSuccess('Avatar colours saved.');
      return true;
    } catch (err) {
      showError(err.status === 400 ? err.message : 'Could not save avatar colours. Please try again.');
      return false;
    }
  };

  // One list of fields, each row: field on the left, its action on the right. Log out ends the section, away from navigation.
  return (
    <>
    <section className="pf-subsection" aria-labelledby="pf-basic-title">
      <div className="pf-subsection__head">
        <h2 id="pf-basic-title" className="pf-subsection__title">Account</h2>
        <p className="ryc-meta pf-help">How you appear on your reviews, photos and public profile.</p>
      </div>
      <div className="ryc-list pf-fields">
        <form className="ryc-row pf-field-row" onSubmit={handleSubmit}>
          <div className="ryc-field">
            <label className="ryc-label" htmlFor="profile-username">Username</label>
            <input
              id="profile-username"
              className="ryc-input"
              value={isEditing ? username : user.username}
              onChange={(e) => setUsername(e.target.value)}
              readOnly={!isEditing}
              required
              minLength={3}
              maxLength={50}
              pattern="[A-Za-z0-9_\-]+"
              autoComplete="username"
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={error ? 'profile-username-error' : isEditing ? 'profile-username-help' : undefined}
            />
            {error
              ? <span id="profile-username-error" className="ryc-field__error" role="alert">{error}</span>
              : isEditing && <span id="profile-username-help" className="ryc-field__help">3-50 letters, numbers, underscores or hyphens.</span>}
          </div>
          <div className="pf-actions">
            {/* Keys stop React reusing the clicked type="button" as the Save type="submit", which submitted the form at once. */}
            {isEditing ? (
              <>
                <button key="save" type="submit" className="ryc-btn" disabled={saving}>
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button type="button" className="ryc-btn ryc-btn--text" onClick={handleCancel} disabled={saving}>
                  Cancel
                </button>
              </>
            ) : (
              <button key="edit" type="button" className="ryc-btn ryc-btn--text" onClick={startEditing}>
                Change username
              </button>
            )}
          </div>
        </form>

        <div className="ryc-row pf-field-row">
          <div className="ryc-field">
            <label className="ryc-label" htmlFor="profile-email">Email</label>
            <input id="profile-email" type="email" className="ryc-input" value={user.email || ''} readOnly aria-describedby="profile-email-help" />
            <span id="profile-email-help" className="ryc-field__help">Email can't be changed here.</span>
          </div>
        </div>

        <div className="ryc-row pf-field-row">
          <AvatarColorPicker user={user} onColorChange={handleAvatarColorChange} />
        </div>
      </div>
    </section>
    <button type="button" className="ryc-btn ryc-btn--danger pf-logout" onClick={onLogout}>Log out</button>
    </>
  );
}
