import React from 'react';
import { Stars, StateBlock } from '../ui';
import { formatRating } from '../../utils/courtFormat';
import ReviewItem from './ReviewItem';
import { REVIEW_SORTS } from './useCourt';

function RatingBreakdown({ breakdown }) {
  if (!breakdown) return null;
  const counts = [5, 4, 3, 2, 1].map((star) => [star, Number(breakdown[star]) || 0]);
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  if (!total) return null;
  return (
    <ul className="rating-breakdown" aria-label="Rating breakdown">
      {counts.map(([star, n]) => (
        <li key={star} className="rating-breakdown__row">
          <span className="rating-breakdown__label">{star} star{star === 1 ? '' : 's'}</span>
          <span className="rating-breakdown__bar" aria-hidden="true">
            <span style={{ width: `${(n / total) * 100}%` }} />
          </span>
          <span className="rating-breakdown__count">{n}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ReviewList({
  court, reviews, loading, error, sort, onSortChange, loggedIn, onWrite, onEdit, onDelete,
}) {
  const ownReview = reviews.find((r) => r.is_own_review);
  const count = Number(court.review_count) || reviews.length;

  let writeAction;
  if (!loggedIn) {
    writeAction = <button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }))}><i className="bi bi-box-arrow-in-right" aria-hidden="true" />Log in to write a review</button>;
  } else if (ownReview) {
    writeAction = <button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => onEdit(ownReview)}><i className="bi bi-pencil" aria-hidden="true" />Edit your review</button>;
  } else {
    writeAction = <button type="button" className="ryc-btn ryc-btn--primary" onClick={onWrite}><i className="bi bi-pencil-square" aria-hidden="true" />{count ? 'Write a review' : 'Write the first review'}</button>;
  }

  let body;
  if (loading) body = <StateBlock variant="loading" message="Loading reviews…" />;
  else if (error) body = <StateBlock variant="error" title="Reviews could not load" message={error} />;
  else if (!reviews.length) body = <StateBlock variant="empty" title="No reviews yet" message="Played here? Tell others what it is like." action={!ownReview ? writeAction : null} />;
  else {
    body = (
      <ul className="reviews__list">
        {reviews.map((review) => <ReviewItem key={review.id} review={review} onEdit={onEdit} onDelete={onDelete} />)}
      </ul>
    );
  }

  return (
    <section className="ryc-card court-section" aria-labelledby="reviews-title">
      <div className="court-section__head">
        <div>
          <h2 id="reviews-title" className="court-section__title">Reviews ({count})</h2>
          {count > 0 && (
            <p className="reviews__average">
              <Stars value={court.average_rating} />
              <span>{formatRating(court.average_rating)} out of 5</span>
            </p>
          )}
        </div>
        {writeAction}
      </div>

      <RatingBreakdown breakdown={court.rating_breakdown} />

      {reviews.length > 1 && (
        <div className="reviews__sort">
          <label className="ryc-label" htmlFor="review-sort">Sort by</label>
          <select id="review-sort" className="form-select form-select-sm" value={sort} onChange={(e) => onSortChange(e.target.value)}>
            {REVIEW_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      )}

      {body}
    </section>
  );
}
