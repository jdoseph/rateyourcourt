import React, { useState } from 'react';
import { StateBlock } from '../ui';
import ReviewItem from './ReviewItem';
import { REVIEW_SORTS } from './useCourt';

const FIRST_REVIEWS = 5;

function RatingBreakdown({ breakdown }) {
  if (!breakdown) return null;
  const counts = [5, 4, 3, 2, 1].map((star) => [star, Number(breakdown[star]) || 0]);
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  if (!total) return null;
  return (
    <ul className="ryc-card rating-breakdown" aria-label="Rating breakdown">
      {counts.map(([star, n]) => (
        <li key={star} className="rating-breakdown__row">
          <span className="ryc-num">{star}<span className="visually-hidden"> star{star === 1 ? '' : 's'}</span></span>
          <span className="rating-breakdown__bar" aria-hidden="true">
            <span style={{ width: `${(n / total) * 100}%` }} />
          </span>
          <span className="ryc-num rating-breakdown__count">{n}<span className="visually-hidden"> reviews</span></span>
        </li>
      ))}
    </ul>
  );
}

export default function ReviewList({
  court, reviews, loading, error, onRetry, sort, onSortChange, loggedIn, onWrite, onEdit, onDelete,
}) {
  // Expanded for one sort only, so picking another sort collapses back to the first few.
  const [expandedSort, setExpandedSort] = useState(null);
  const expanded = expandedSort === sort;
  const ownReview = reviews.find((r) => r.is_own_review);
  const count = Number(court.review_count) || reviews.length;

  let writeAction;
  if (!loggedIn) {
    writeAction = <button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }))}>Log in to write a review</button>;
  } else if (ownReview) {
    writeAction = <button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => onEdit(ownReview)}>Edit your review</button>;
  } else {
    writeAction = <button type="button" className="ryc-btn" onClick={onWrite}>{count ? 'Write a review' : 'Write the first review'}</button>;
  }

  let body;
  if (loading) body = <StateBlock variant="loading" message="Loading reviews…" />;
  else if (error) {
    body = (
      <StateBlock
        variant="error"
        title="Reviews could not load"
        message={error}
        action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={onRetry}>Try again</button>}
      />
    );
  } else if (!reviews.length) body = <StateBlock variant="empty" message="No reviews yet. Played here? Tell others what it is like." />;
  else {
    // shortcut: loads every review, page on the server if courts get hundreds of reviews
    const shown = expanded ? reviews : reviews.slice(0, FIRST_REVIEWS);
    body = (
      <>
        <ul className="ryc-list reviews__list">
          {shown.map((review) => <ReviewItem key={review.id} courtId={court.id} review={review} onEdit={onEdit} onDelete={onDelete} />)}
        </ul>
        {shown.length < reviews.length && (
          <button type="button" className="ryc-btn ryc-btn--ghost reviews__more" onClick={() => setExpandedSort(sort)}>
            Show all {reviews.length} reviews
          </button>
        )}
      </>
    );
  }

  return (
    <section className="court-section reviews" aria-labelledby="reviews-title">
      <div className="court-section__head">
        <h2 id="reviews-title">Reviews {count > 0 && <span className="ryc-meta ryc-num">{count}</span>}</h2>
        {writeAction}
      </div>

      <RatingBreakdown breakdown={court.rating_breakdown} />

      {reviews.length > 1 && (
        <div className="ryc-tabs reviews__sort" role="group" aria-label="Sort reviews">
          {REVIEW_SORTS.map((s) => (
            <button
              key={s.value}
              type="button"
              className={s.value === sort ? 'active' : undefined}
              aria-pressed={s.value === sort}
              onClick={() => onSortChange(s.value)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {body}
    </section>
  );
}
