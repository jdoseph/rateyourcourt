import React from 'react';
import { Modal } from 'react-bootstrap';

/** Accessible yes/no dialog (focus trap, Esc to cancel). Render with `show` false to keep it closed. */
export default function ConfirmDialog({ show, title, children, confirmLabel = 'Confirm', danger = false, busy = false, onConfirm, onCancel }) {
  return (
    <Modal show={show} onHide={busy ? undefined : onCancel} centered>
      <Modal.Header closeButton={!busy}>
        <Modal.Title as="h2" className="fs-5">{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <button type="button" className="ryc-btn ryc-btn--secondary" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className={`ryc-btn ${danger ? 'ryc-btn--danger' : 'ryc-btn--primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </Modal.Footer>
    </Modal>
  );
}
