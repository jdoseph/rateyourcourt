import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../../api';
import { Stars } from '../ui';
import PhotoLightbox from '../Photos/PhotoLightbox';
import HelpfulButton from './HelpfulButton';

const formatDate = (iso) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export default function ReviewItem({ courtId, review, onEdit, onDelete }) {
  const [openIndex, setOpenIndex] = useState(null);
  const name = review.show_avatar ? review.username || 'Former member' : 'Anonymous';
  const photos = review.photos || [];

  return (
    <li className="review">
      <span className="ryc-avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
      <div className="review__body">
        <div className="review__head">
          {review.show_avatar && review.username
            ? <Link className="review__name" to={`/players/${encodeURIComponent(review.username)}`}>{name}</Link>
            : <span className="review__name">{name}</span>}
          {review.is_own_review && <span className="ryc-meta">You</span>}
          <time className="ryc-meta ryc-num" dateTime={review.created_at}>{formatDate(review.created_at)}</time>
          <Stars value={review.rating} />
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
            <PhotoLightbox photos={photos} index={openIndex} onIndexChange={setOpenIndex} onClose={() => setOpenIndex(null)} label="Review photo" own={review.is_own_review} />
          </>
        )}

        <div className="review__actions">
          <HelpfulButton courtId={courtId} review={review} />
          {review.is_own_review && (<>
            <button type="button" className="ryc-btn ryc-btn--text" onClick={() => onEdit(review)}>Edit<span className="visually-hidden"> your review</span></button>
            <button type="button" className="ryc-btn ryc-btn--danger" onClick={() => onDelete(review)}>Delete<span className="visually-hidden"> your review</span></button>
          </>)}
        </div>
      </div>
    </li>
  );
}
