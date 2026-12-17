import React from 'react';

export default function Stars({ value = 0, max = 5 }) {
  const rating = Math.min(max, Math.max(0, Number(value) || 0));
  const filled = Math.round(rating);
  return (
    <span className="ryc-stars" role="img" aria-label={`Rated ${Number(rating.toFixed(1))} out of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < filled ? 'ryc-stars__star is-filled' : 'ryc-stars__star'} aria-hidden="true">★</span>
      ))}
    </span>
  );
}
