import React from 'react';
import Modal from 'react-bootstrap/Modal';
import './Profile.css';

const CONFIRM_CLASS = { danger: 'ryc-btn--danger', warning: 'ryc-btn--danger', info: 'ryc-btn--primary' };

export default function ConfirmationModal({
  show,
  onHide,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
}) {
  return (
    <Modal show={show} onHide={onHide} centered aria-labelledby="confirm-modal-title">
      <Modal.Header closeButton>
        <Modal.Title id="confirm-modal-title" as="h2" className="h5">{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="pf-confirm__message">{message}</p>
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="ryc-btn ryc-btn--secondary" onClick={onHide}>
          {cancelText}
        </button>
        <button
          type="button"
          className={`ryc-btn ${CONFIRM_CLASS[type] || CONFIRM_CLASS.danger}`}
          onClick={() => {
            onConfirm();
            onHide();
          }}
        >
          {confirmText}
        </button>
      </Modal.Footer>
    </Modal>
  );
}
