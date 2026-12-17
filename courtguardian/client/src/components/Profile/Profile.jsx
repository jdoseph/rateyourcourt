import React, { useState } from 'react';
import AvatarColorPicker from './AvatarColorPicker';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import './Profile.css';

export default function Profile({ user, onUserUpdate }) {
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

  return (
    <div>
      <div className="pf-section-head">
        <h2 className="pf-section-title">Profile</h2>
      </div>

      <section className="pf-subsection" aria-labelledby="pf-avatar-title">
        <h3 id="pf-avatar-title" className="pf-subsection__title">Avatar</h3>
        <AvatarColorPicker user={user} onColorChange={handleAvatarColorChange} />
      </section>

      <section className="pf-subsection" aria-labelledby="pf-basic-title">
        <h3 id="pf-basic-title" className="pf-subsection__title">Basic information</h3>
        <form className="pf-form" onSubmit={handleSubmit}>
          <div className="pf-row">
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="profile-username">Username</label>
              <input
                id="profile-username"
                className="ryc-input pf-input"
                value={isEditing ? username : user.username}
                onChange={(e) => setUsername(e.target.value)}
                readOnly={!isEditing}
                required
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9_\-]+"
                autoComplete="username"
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={error ? 'profile-username-error' : 'profile-username-help'}
              />
              {error
                ? <span id="profile-username-error" className="ryc-field__error" role="alert">{error}</span>
                : <span id="profile-username-help" className="ryc-field__help">3-50 letters, numbers, underscores or hyphens.</span>}
            </div>
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="profile-email">Email</label>
              <input id="profile-email" type="email" className="ryc-input pf-input" value={user.email || ''} readOnly />
              <span className="ryc-field__help">Email can't be changed here.</span>
            </div>
          </div>

          <div className="pf-actions">
            {isEditing ? (
              <>
                <button type="button" className="ryc-btn ryc-btn--secondary" onClick={handleCancel} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="ryc-btn ryc-btn--primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </>
            ) : (
              <button type="button" className="ryc-btn ryc-btn--primary" onClick={startEditing}>
                Edit profile
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
