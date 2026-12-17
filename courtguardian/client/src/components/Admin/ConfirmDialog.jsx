import React, { useId } from 'react';
import { Modal } from 'react-bootstrap';

/** Accessible yes/no dialog (focus trap, Esc to cancel). Render with `show` false to keep it closed. */
export default function ConfirmDialog({ show, title, children, confirmLabel = 'Confirm', danger = false, busy = false, onConfirm, onCancel }) {
  const titleId = useId();
  return (
    <Modal show={show} onHide={busy ? undefined : onCancel} centered aria-labelledby={titleId}>
      <Modal.Header closeButton={!busy}>
        <Modal.Title as="h2" id={titleId}>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <button type="button" className="ryc-btn ryc-btn--text" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className={`ryc-btn${danger ? ' admin-btn--danger' : ''}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </Modal.Footer>
    </Modal>
  );
}
