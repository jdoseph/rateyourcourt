import React, { useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';

const MAX = 280;

// The user's private note on one saved court, edited in place. onSaved(note) updates the parent list.
export default function SavedCourtNote({ court, onSaved }) {
  const { showError } = useToast();
  const [draft, setDraft] = useState(null); // null = not editing
  const [saving, setSaving] = useState(false);
  const id = `note-${court.id}`;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiFetch(`/users/saved-courts/${court.id}`, { method: 'PUT', body: { note: draft } });
      onSaved(data?.savedCourt?.note ?? null);
      setDraft(null);
    } catch {
      showError('Could not save the note. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (draft === null) {
    return (
      <div className="pf-note">
        {court.note && <p className="pf-item__body">{court.note}</p>}
        <button
          type="button"
          className="ryc-btn ryc-btn--text pf-note__toggle"
          onClick={() => setDraft(court.note || '')}
          aria-label={`${court.note ? 'Edit' : 'Add'} note for ${court.name}`}
        >
          {court.note ? 'Edit note' : 'Add note'}
        </button>
      </div>
    );
  }

  return (
    <form className="pf-note" onSubmit={save}>
      <label className="visually-hidden" htmlFor={id}>Note for {court.name}</label>
      <textarea
        id={id}
        className="ryc-input pf-note__input"
        rows={3}
        maxLength={MAX}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Best time to go, gate code, which court has the good net…"
        autoFocus
      />
      <div className="pf-actions">
        <button type="submit" className="ryc-btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" className="ryc-btn ryc-btn--text" onClick={() => setDraft(null)} disabled={saving}>Cancel</button>
        <span className="ryc-meta ryc-num">{draft.length}/{MAX}</span>
      </div>
    </form>
  );
}
