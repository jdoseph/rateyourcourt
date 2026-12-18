import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StateBlock } from '../ui';
import PhotoGallery from '../Photos/PhotoGallery';
import ConfirmationModal from '../Profile/ConfirmationModal';
import CourtHeader from './CourtHeader';
import CourtConditions from './CourtConditions';
import CourtStats from './CourtStats';
import CourtVerification from './CourtVerification';
import ReviewList from './ReviewList';
import ReviewModal from './ReviewModal';
import useCourt from './useCourt';
import './CourtDetails.css';

export default function CourtDetails({ courtId }) {
  const { user } = useAuth();
  const loggedIn = Boolean(user);
  const { showSuccess, showError } = useToast();
  const data = useCourt(courtId, loggedIn);
  const { court, courtStatus, refresh } = data;

  const [modal, setModal] = useState({ show: false, review: null });
  const [pendingDelete, setPendingDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const refreshAfterChange = (message) => {
    showSuccess(message);
    refresh().catch(() => showError('Saved, but the page could not refresh. Reload to see the latest.'));
  };

  const handleToggleSave = async () => {
    setSaving(true);
    try {
      const saved = await data.toggleSaved();
      showSuccess(saved ? 'Court saved to your profile.' : 'Court removed from your saved list.');
    } catch (err) {
      showError(err.message || 'Could not update saved courts. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const deleteReview = async () => {
    const review = pendingDelete;
    setPendingDelete(null);
    try {
      await apiFetch(`/courts/${courtId}/reviews/${review.id}`, { method: 'DELETE' });
      refreshAfterChange('Review deleted.');
    } catch (err) {
      showError(err.message);
    }
  };

  if (courtStatus === 'loading') {
    return <div className="ryc-page"><StateBlock variant="loading" message="Loading court…" /></div>;
  }
  if (courtStatus === 'notFound') {
    return (
      <div className="ryc-page">
        <StateBlock
          headingLevel={1}
          variant="empty"
          fuzz="sad"
          title="Court not found"
          message="This court may have been removed, or the link is wrong."
          action={<Link className="ryc-btn" to="/search?show=all">Browse courts</Link>}
        />
      </div>
    );
  }
  if (courtStatus === 'error') {
    return (
      <div className="ryc-page">
        <StateBlock
          headingLevel={1}
          variant="error"
          title="Court could not load"
          message={data.courtError}
          action={<button type="button" className="ryc-btn" onClick={data.retry}>Try again</button>}
        />
      </div>
    );
  }

  const openReview = () => {
    const own = data.reviews.find((r) => r.is_own_review);
    setModal({ show: true, review: own || null });
  };

  return (
    <div className="ryc-page court-page">
      <CourtHeader court={court} canSave={loggedIn} isSaved={data.isSaved} saving={saving} onToggleSave={handleToggleSave} />
      <CourtStats court={court} canAdd={Boolean(data.verification)} />
      <CourtConditions courtId={courtId} loggedIn={loggedIn} />

      <ReviewList
        court={court}
        reviews={data.reviews}
        loading={data.reviewsLoading}
        error={data.reviewsError}
        onRetry={data.retryReviews}
        sort={data.sort}
        onSortChange={data.setSort}
        loggedIn={loggedIn}
        onWrite={() => setModal({ show: true, review: null })}
        onEdit={(review) => setModal({ show: true, review })}
        onDelete={setPendingDelete}
      />

      {(loggedIn || data.photos.length > 0) && (
        <section className="court-section" aria-labelledby="photos-title">
          <div className="court-section__head">
            <h2 id="photos-title">Photos {data.photos.length > 0 && <span className="ryc-meta ryc-num">{data.photos.length}</span>}</h2>
            {loggedIn && <button type="button" className="ryc-btn ryc-btn--text" onClick={openReview}>Add photos</button>}
          </div>
          {data.photosLoading
            ? <StateBlock variant="loading" message="Loading photos…" />
            : data.photos.length > 0
              ? <PhotoGallery photos={data.photos} />
              : <StateBlock variant="empty" fuzz={false} message="No photos yet. Photos added to reviews show up here." />}
        </section>
      )}

      <CourtVerification courtId={courtId} court={court} data={data.verification} loggedIn={loggedIn} onVerificationSubmitted={() => refresh().catch(() => {})} />

      <ReviewModal
        show={modal.show}
        review={modal.review}
        courtId={courtId}
        user={user}
        onHide={() => setModal((m) => ({ ...m, show: false }))}
        onSaved={(message) => {
          setModal((m) => ({ ...m, show: false }));
          refreshAfterChange(message);
        }}
      />

      <ConfirmationModal
        show={Boolean(pendingDelete)}
        onHide={() => setPendingDelete(null)}
        onConfirm={deleteReview}
        title="Delete review"
        message="Delete your review and its photos? This cannot be undone."
        confirmText="Delete review"
        type="danger"
      />
    </div>
  );
}
