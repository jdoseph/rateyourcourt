import React, { useEffect, useState } from 'react';
import Modal from 'react-bootstrap/Modal';
import { apiFetch, resolveMediaUrl } from '../../api';
import ReviewPhotoUpload from '../Photos/ReviewPhotoUpload';
import { uploadReviewPhotos } from './useCourt';

const RATING_LABELS = { 5: 'Excellent', 4: 'Good', 3: 'Average', 2: 'Poor', 1: 'Terrible' };

// Add a review, or edit `review` when given. onSaved(message) runs after a successful save.
export default function ReviewModal({ show, onHide, courtId, review, user, onSaved }) {
  const editing = Boolean(review);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [newPhotos, setNewPhotos] = useState([]);
  const [removedIds, setRemovedIds] = useState([]);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadKey, setUploadKey] = useState(0);

  useEffect(() => {
    if (!show) return;
    setRating(review?.rating ?? 5);
    setComment(review?.comment ?? '');
    setNewPhotos([]);
    setRemovedIds([]);
    setError(null);
    setUploadKey((k) => k + 1);
  }, [show, review]);

  const existingPhotos = review?.photos || [];
  const anonymous = user?.privacy_settings?.showReviews === false;

  const toggleRemoved = (id) => setRemovedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const body = { rating, comment };
      const saved = editing
        ? await apiFetch(`/courts/${courtId}/reviews/${review.id}`, { method: 'PUT', body })
        : await apiFetch(`/courts/${courtId}/reviews`, { method: 'POST', body });
      const reviewId = saved?.id ?? review?.id;

      // The review itself is saved; photo failures are reported but do not undo it.
      let photoProblem = false;
      await Promise.all(removedIds.map((photoId) => apiFetch(`/courts/${courtId}/reviews/${reviewId}/photos/${photoId}`, { method: 'DELETE' })))
        .catch(() => { photoProblem = true; });
      await uploadReviewPhotos(courtId, reviewId, newPhotos).catch(() => { photoProblem = true; });

      const verb = editing ? 'updated' : 'posted';
      onSaved(photoProblem ? `Review ${verb}, but some photos could not be saved.` : `Review ${verb}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={submitting ? undefined : onHide} centered aria-labelledby="review-modal-title">
      <form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!submitting}>
          <Modal.Title as="h2" id="review-modal-title">{editing ? 'Edit your review' : 'Write a review'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {anonymous && (
            <div className="review-modal__notice">
              <i className="bi bi-incognito" aria-hidden="true" />
              <p>
                <strong>Posting anonymously.</strong> You turned off public reviews, so your name and avatar stay hidden.
                Change this in Profile, Account Settings.
              </p>
            </div>
          )}

          <div className="ryc-field">
            <label className="ryc-label" htmlFor="review-rating">Rating</label>
            <select id="review-rating" className="form-select" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}: {RATING_LABELS[n]}</option>
              ))}
            </select>
          </div>

          <div className="ryc-field">
            <label className="ryc-label" htmlFor="review-comment">Comment</label>
            <textarea
              id="review-comment"
              className="form-control"
              rows={4}
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Surface, nets, lights, crowds…"
            />
          </div>

          {existingPhotos.length > 0 && (
            <fieldset className="ryc-field">
              <legend className="ryc-label">Your photos</legend>
              <ul className="review-photos">
                {existingPhotos.map((photo, i) => {
                  const removed = removedIds.includes(photo.id);
                  return (
                    <li key={photo.id} className={`review-photos__item${removed ? ' is-removed' : ''}`}>
                      <img src={resolveMediaUrl(photo.thumbnail_url || photo.photo_url)} alt={`Your upload ${i + 1}`} />
                      <button
                        type="button"
                        className="photo-remove"
                        aria-pressed={removed}
                        aria-label={`Remove photo ${i + 1}`}
                        onClick={() => toggleRemoved(photo.id)}
                      >
                        <i className={`bi ${removed ? 'bi-arrow-counterclockwise' : 'bi-x'}`} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {removedIds.length > 0 && <p className="ryc-field__help">Marked photos are removed when you save.</p>}
            </fieldset>
          )}

          <div className="ryc-field">
            <span className="ryc-label">{editing ? 'Add photos (optional)' : 'Photos (optional)'}</span>
            <ReviewPhotoUpload key={uploadKey} onPhotosSelected={setNewPhotos} maxPhotos={3} />
          </div>

          {error && <p className="ryc-field__error review-modal__error" role="alert">{error}</p>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="ryc-btn ryc-btn--secondary" onClick={onHide} disabled={submitting}>Cancel</button>
          <button type="submit" className="ryc-btn ryc-btn--primary" disabled={submitting} aria-busy={submitting}>
            {submitting && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Post review'}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
