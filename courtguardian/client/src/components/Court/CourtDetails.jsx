import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StateBlock } from '../ui';
import PhotoGallery from '../Photos/PhotoGallery';
import ConfirmationModal from '../Profile/ConfirmationModal';
import CourtHeader from './CourtHeader';
import CourtStats from './CourtStats';
import CourtVerification from './CourtVerification';
import ReviewList from './ReviewList';
import ReviewModal from './ReviewModal';
import useCourt from './useCourt';
import './CourtDetails.css';

// `user` prop is a fallback until App.js reads the user from AuthContext.
export default function CourtDetails({ courtId, user: userProp }) {
  const { user: authUser } = useAuth();
  const user = authUser || userProp || null;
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
    return <main className="ryc-page"><StateBlock variant="loading" message="Loading court…" /></main>;
  }
  if (courtStatus === 'notFound') {
    return (
      <main className="ryc-page">
        <StateBlock
          variant="empty"
          title="Court not found"
          message="This court may have been removed, or the link is wrong."
          action={<Link className="ryc-btn ryc-btn--primary" to="/search?show=all">Browse courts</Link>}
        />
      </main>
    );
  }
  if (courtStatus === 'error') {
    return (
      <main className="ryc-page">
        <StateBlock
          variant="error"
          title="Court could not load"
          message={data.courtError}
          action={<button type="button" className="ryc-btn ryc-btn--primary" onClick={data.retry}>Try again</button>}
        />
      </main>
    );
  }

  return (
    <main className="ryc-page court-page">
      <CourtHeader court={court} canSave={loggedIn} isSaved={data.isSaved} saving={saving} onToggleSave={handleToggleSave} />
      <CourtStats court={court} />

      <CourtVerification courtId={courtId} court={court} loggedIn={loggedIn} onVerificationSubmitted={() => refresh().catch(() => {})} />

      <section className="ryc-card court-section" aria-labelledby="photos-title">
        <h2 id="photos-title" className="court-section__title">
          Photos {data.photos.length > 0 && `(${data.photos.length})`}
        </h2>
        {data.photosLoading ? <StateBlock variant="loading" message="Loading photos…" /> : <PhotoGallery photos={data.photos} />}
      </section>

      <ReviewList
        court={court}
        reviews={data.reviews}
        loading={data.reviewsLoading}
        error={data.reviewsError}
        sort={data.sort}
        onSortChange={data.setSort}
        loggedIn={loggedIn}
        onWrite={() => setModal({ show: true, review: null })}
        onEdit={(review) => setModal({ show: true, review })}
        onDelete={setPendingDelete}
      />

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
    </main>
  );
}
