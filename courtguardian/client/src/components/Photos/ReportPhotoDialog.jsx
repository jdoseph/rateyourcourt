import React, { useId, useState } from 'react';
import Modal from 'react-bootstrap/Modal';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';

// Must match REPORT_REASONS in server/routes/moderation.js.
export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'inappropriate', label: 'Inappropriate or offensive' },
  { value: 'wrong_court', label: 'Not this court' },
  { value: 'other', label: 'Something else' },
];
const MAX_NOTE = 500;

/** Small flat dialog that reports one photo. `photo` null keeps it closed. */
export default function ReportPhotoDialog({ photo, onClose }) {
  const id = useId();
  const { showSuccess, showError } = useToast();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setReason('');
    setNote('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!reason || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/photos/${photo.photo_type}/${photo.id}/report`, { method: 'POST', body: { reason, note: note.trim() } });
      showSuccess('Thanks. A moderator will look at this photo.');
      setBusy(false);
      setReason('');
      setNote('');
      onClose();
    } catch (err) {
      setBusy(false);
      showError(err.message || 'Could not report photo');
    }
  };

  return (
    <Modal show={Boolean(photo)} onHide={close} centered aria-labelledby={`${id}-title`} className="photo-report" backdropClassName="photo-report__backdrop">
      <form onSubmit={submit}>
        <Modal.Header closeButton={!busy}>
          <Modal.Title as="h2" id={`${id}-title`}>Report photo</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <fieldset className="ryc-field">
            <legend className="ryc-label">Reason</legend>
            {REPORT_REASONS.map((r) => (
              <div key={r.value} className="form-check photo-report__option">
                <input className="form-check-input" type="radio" name={`${id}-reason`} id={`${id}-${r.value}`} value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} required />
                <label className="form-check-label" htmlFor={`${id}-${r.value}`}>{r.label}</label>
              </div>
            ))}
          </fieldset>
          <div className="ryc-field mb-0">
            <label className="ryc-label" htmlFor={`${id}-note`}>Note (optional)</label>
            <textarea id={`${id}-note`} className="ryc-input" value={note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} />
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="ryc-btn ryc-btn--text" onClick={close} disabled={busy}>Cancel</button>
          <button type="submit" className="ryc-btn" disabled={!reason || busy}>{busy ? 'Sending…' : 'Report'}</button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
