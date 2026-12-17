import React from 'react';
import { formatRating, pluralize, ratingTier } from '../../utils/courtFormat';

// size: 'sm' | 'md' | 'lg'. count === 0 renders a neutral "New" chip instead of 0.0.
export default function RatingChip({ average, count, size = 'md' }) {
  const tier = ratingTier(average, count);
  const hasCount = count !== undefined && count !== null;
  const label = tier === 'none'
    ? 'No reviews yet'
    : `Rated ${formatRating(average)} out of 5${hasCount ? ` from ${pluralize(Number(count), 'review')}` : ''}`;
  return (
    <span className={`ryc-rating ryc-rating--${size}`} data-tier={tier} role="img" aria-label={label} title={label}>
      {tier === 'none' ? 'New' : formatRating(average)}
    </span>
  );
}
