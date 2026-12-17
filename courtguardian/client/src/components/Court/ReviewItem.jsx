import React, { useState } from 'react';
import { resolveMediaUrl } from '../../api';
import { Stars } from '../ui';
import PhotoLightbox from '../Photos/PhotoLightbox';

function Avatar({ review }) {
  const colors = review.show_avatar && review.avatar_colors;
  if (!colors) {
    return (
      <span className="review-avatar review-avatar--anon" aria-hidden="true">
        <i className="bi bi-person-fill" />
      </span>
    );
  }
  return (
    <span
      className="review-avatar"
      aria-hidden="true"
      // User-chosen avatar colours are data, not theme colours.
      style={{ background: `linear-gradient(135deg, ${colors.start}, ${colors.end})` }}
    >
      {(review.username || '?').charAt(0).toUpperCase()}
      {review.is_own_review && <span className="review-avatar__own"><i className="bi bi-check" /></span>}
    </span>
  );
}

export default function ReviewItem({ review, onEdit, onDelete }) {
  const [openIndex, setOpenIndex] = useState(null);
  const name = review.show_avatar ? review.username || 'Former member' : 'Anonymous';
  const photos = review.photos || [];

  return (
    <li className="review">
      <div className="review__head">
        <Avatar review={review} />
        <div className="review__who">
          <span className="review__name">{name}{review.is_own_review && <span className="ryc-chip ryc-chip--info">You</span>}</span>
          <span className="review__meta">
            <Stars value={review.rating} />
            <span>{review.rating}/5</span>
            <time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString()}</time>
          </span>
        </div>
        {review.is_own_review && (
          <div className="review__actions">
            <button type="button" className="ryc-btn ryc-btn--ghost ryc-btn--icon" onClick={() => onEdit(review)} aria-label="Edit your review">
              <i className="bi bi-pencil" aria-hidden="true" />
            </button>
            <button type="button" className="ryc-btn ryc-btn--ghost ryc-btn--icon review__delete" onClick={() => onDelete(review)} aria-label="Delete your review">
              <i className="bi bi-trash" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {review.comment && <p className="review__comment">{review.comment}</p>}

      {photos.length > 0 && (
        <>
          <ul className="review-photos">
            {photos.map((photo, i) => (
              <li key={photo.id} className="review-photos__item">
                <button type="button" className="photo-thumb" onClick={() => setOpenIndex(i)} aria-label={`Open photo ${i + 1} from ${name}'s review`}>
                  <img src={resolveMediaUrl(photo.thumbnail_url || photo.photo_url)} alt="" loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
          <PhotoLightbox photos={photos} index={openIndex} onIndexChange={setOpenIndex} onClose={() => setOpenIndex(null)} label="Review photo" />
        </>
      )}
    </li>
  );
}
