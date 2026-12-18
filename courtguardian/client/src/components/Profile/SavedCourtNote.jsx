import React, { useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';

const MAX = 280;

// The user's private note on one saved court. The row owns the Add/Edit button and passes editing;
// onSaved(note) updates the parent list, onClose ends editing.
export default function SavedCourtNote({ court, editing, onSaved, onClose }) {
  const { showError } = useToast();
  const [draft, setDraft] = useState(court.note || '');
  const [saving, setSaving] = useState(false);
  const id = `note-${court.id}`;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiFetch(`/users/saved-courts/${court.id}`, { method: 'PUT', body: { note: draft } });
      onSaved(data?.savedCourt?.note ?? null);
      onClose();
    } catch {
      showError('Could not save the note. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) return court.note ? <p className="pf-item__body">{court.note}</p> : null;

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
        <button type="button" className="ryc-btn ryc-btn--text" onClick={onClose} disabled={saving}>Cancel</button>
        <span className="ryc-meta ryc-num">{draft.length}/{MAX}</span>
      </div>
    </form>
  );
}
