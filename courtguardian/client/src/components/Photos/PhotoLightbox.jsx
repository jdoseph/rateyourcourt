import React, { useState } from 'react';
import Modal from 'react-bootstrap/Modal';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../../api';
import { useAuth } from '../../context/AuthContext';
import ReportPhotoDialog from './ReportPhotoDialog';
import './Photos.css';

// Controlled lightbox: index === null means closed. Modal supplies the focus trap, Esc and scroll lock.
// own: the viewer uploaded these photos (review photos carry no user_id, so the caller says so).
export default function PhotoLightbox({ photos, index, onIndexChange, onClose, label = 'Court photo', own = false }) {
  const open = index !== null && index >= 0 && index < photos.length;
  const photo = open ? photos[index] : null;
  const hasPrev = open && index > 0;
  const hasNext = open && index < photos.length - 1;
  const { user } = useAuth();
  const [reporting, setReporting] = useState(null);
  const canReport = Boolean(user && photo?.photo_type && !own && photo.user_id !== user.id);

  const onKeyDown = (e) => {
    if (reporting) return; // keys typed in the report dialog bubble here through the portal
    if (e.key === 'ArrowLeft' && hasPrev) onIndexChange(index - 1);
    if (e.key === 'ArrowRight' && hasNext) onIndexChange(index + 1);
  };

  return (
    <Modal show={open} onHide={onClose} fullscreen centered contentClassName="photo-lightbox" aria-labelledby="photo-lightbox-title" onKeyDown={onKeyDown}>
      {photo && (
        <>
          <div className="photo-lightbox__bar">
            <h2 id="photo-lightbox-title" className="photo-lightbox__count" aria-live="polite">
              {label} {index + 1} of {photos.length}
            </h2>
            <button type="button" className="photo-lightbox__btn" onClick={onClose} aria-label="Close photo viewer">
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          <div className="photo-lightbox__stage">
            {photos.length > 1 && (
              <button type="button" className="photo-lightbox__btn photo-lightbox__nav photo-lightbox__nav--prev" onClick={() => onIndexChange(index - 1)} disabled={!hasPrev} aria-label="Previous photo">
                <i className="bi bi-chevron-left" aria-hidden="true" />
              </button>
            )}
            <img className="photo-lightbox__img" src={resolveMediaUrl(photo.photo_url)} alt={`Upload ${index + 1} of ${photos.length}${photo.username ? ` by ${photo.username}` : ''}`} />
            {photos.length > 1 && (
              <button type="button" className="photo-lightbox__btn photo-lightbox__nav photo-lightbox__nav--next" onClick={() => onIndexChange(index + 1)} disabled={!hasNext} aria-label="Next photo">
                <i className="bi bi-chevron-right" aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="photo-lightbox__meta">
            {photo.created_at && <span>{new Date(photo.created_at).toLocaleDateString()}</span>}
            {photo.username && <span>by <Link to={`/players/${encodeURIComponent(photo.username)}`}>{photo.username}</Link></span>}
            {canReport && (
              <button type="button" className="ryc-btn ryc-btn--text photo-lightbox__report" onClick={() => setReporting(photo)}>Report</button>
            )}
          </p>
        </>
      )}
      <ReportPhotoDialog photo={reporting} onClose={() => setReporting(null)} />
    </Modal>
  );
}
