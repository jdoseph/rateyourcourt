import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from 'react-bootstrap/Modal';
import ConfirmationModal from './ConfirmationModal';
import { StateBlock } from '../ui';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatSportTypes, pluralize } from '../../utils/courtFormat';
import { formatDate } from './formatDate';
import './Profile.css';

const MAX_COMMENT_LENGTH = 2000;

const SORTERS = {
  date: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  rating: (a, b) => b.rating - a.rating,
  court: (a, b) => a.court_name.localeCompare(b.court_name),
};

export default function YourRatings() {
  const { showSuccess, showError } = useToast();
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState('loading');
  const [sortBy, setSortBy] = useState('date');
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ rating: 5, comment: '' });
  const [editError, setEditError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const load = useCallback(async (signal) => {
    setStatus('loading');
    try {
      const data = await apiFetch('/users/reviews', { signal });
      setReviews(data?.reviews || []);
      setStatus('ready');
    } catch (err) {
      if (err.name !== 'AbortError') setStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const sorted = useMemo(() => [...reviews].sort(SORTERS[sortBy]), [reviews, sortBy]);

  const openEdit = (review) => {
    setEditing(review);
    setEditForm({ rating: review.rating, comment: review.comment || '' });
    setEditError(null);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setEditError(null);
    try {
      const result = await apiFetch(`/users/reviews/${editing.id}`, { method: 'PUT', body: editForm });
      const updated = result?.review || editForm;
      setReviews((list) => list.map((r) => (r.id === editing.id
        ? { ...r, rating: updated.rating, comment: updated.comment }
        : r)));
      setEditing(null);
      showSuccess('Review updated.');
    } catch (err) {
      setEditError(err.status === 400 ? err.message : 'Could not update the review. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (review) => {
    setDeletingId(review.id);
    try {
      await apiFetch(`/users/reviews/${review.id}`, { method: 'DELETE' });
      setReviews((list) => list.filter((r) => r.id !== review.id));
      showSuccess('Review deleted.');
    } catch {
      showError('Could not delete the review. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="pf-section-head">
        <h2 className="pf-section-title">Your ratings</h2>
        {status === 'ready' && reviews.length > 1 && (
          <div className="pf-inline-sort">
            <label className="ryc-meta" htmlFor="ratings-sort">Sort by</label>
            <select id="ratings-sort" className="pf-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="date">Date</option>
              <option value="rating">Rating</option>
              <option value="court">Court name</option>
            </select>
          </div>
        )}
      </div>

      {status === 'loading' && <StateBlock variant="loading" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          title="Couldn't load your ratings"
          message="Check your connection and try again."
          action={<button type="button" className="ryc-btn" onClick={() => load()}>Retry</button>}
        />
      )}
      {status === 'ready' && reviews.length === 0 && (
        <StateBlock
          title="No ratings yet"
          message="Rate a court you've played on to help other players."
          action={<Link className="ryc-btn" to="/search?show=all">Find a court</Link>}
        />
      )}

      {status === 'ready' && reviews.length > 0 && (
        <>
          <ul className="ryc-list">
            {sorted.map((review) => (
              <li key={review.id} className="ryc-row pf-item">
                <div className="pf-item__main">
                  <h3 className="pf-item__title"><Link to={`/courts/${review.court_id}`}>{review.court_name}</Link></h3>
                  <p className="ryc-meta pf-item__meta">
                    {formatSportTypes(review.sport_types, '') && <>{formatSportTypes(review.sport_types)} · </>}
                    {formatDate(review.created_at)}
                  </p>
                  {review.comment && <p className="pf-item__body">{review.comment}</p>}
                </div>
                <span className="ryc-num pf-item__side pf-item__score">
                  {review.rating}<span className="pf-faint">/5</span>
                </span>
                <div className="pf-item__actions">
                  <button type="button" className="ryc-btn ryc-btn--text" onClick={() => openEdit(review)} aria-label={`Edit review of ${review.court_name}`}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ryc-btn ryc-btn--danger"
                    onClick={() => setToDelete(review)}
                    disabled={deletingId === review.id}
                    aria-label={`Delete review of ${review.court_name}`}
                  >
                    {deletingId === review.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="ryc-meta pf-count">You have rated {pluralize(reviews.length, 'court')}.</p>
        </>
      )}

      <Modal show={Boolean(editing)} onHide={() => !saving && setEditing(null)} centered aria-labelledby="edit-review-title">
        <form onSubmit={handleEditSubmit}>
          <Modal.Header closeButton>
            <Modal.Title id="edit-review-title" as="h2" className="h5">Edit review: {editing?.court_name}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {editError && <p className="pf-alert" role="alert">{editError}</p>}
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="edit-review-rating">Rating</label>
              <select
                id="edit-review-rating"
                className="ryc-input"
                value={editForm.rating}
                onChange={(e) => setEditForm((f) => ({ ...f, rating: Number(e.target.value) }))}
              >
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{pluralize(n, 'star')}</option>)}
              </select>
            </div>
            <div className="ryc-field">
              <label className="ryc-label" htmlFor="edit-review-comment">Review</label>
              <textarea
                id="edit-review-comment"
                className="ryc-input"
                rows={4}
                maxLength={MAX_COMMENT_LENGTH}
                value={editForm.comment}
                onChange={(e) => setEditForm((f) => ({ ...f, comment: e.target.value }))}
                placeholder="Share your experience…"
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="ryc-btn ryc-btn--text" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="ryc-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save review'}
            </button>
          </Modal.Footer>
        </form>
      </Modal>

      <ConfirmationModal
        show={Boolean(toDelete)}
        onHide={() => setToDelete(null)}
        onConfirm={() => handleDelete(toDelete)}
        title="Delete review"
        message={`Delete your review of "${toDelete?.court_name}"? This can't be undone.`}
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
}
