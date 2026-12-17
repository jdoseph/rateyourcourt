import React from 'react';
import { Link } from 'react-router-dom';
import { RatingChip } from '../ui';
import {
  countMissingFields, formatCourtCount, formatDistanceMiles, formatRating, formatSportTypes,
  formatSurface, highlightParts, pluralize,
} from '../../utils/courtFormat';
import './CourtCard.css';

const DAY_MS = 86400000;

function addedLabel(createdAt) {
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return null;
  const days = Math.floor((Date.now() - created) / DAY_MS);
  if (days < 0 || days > 30) return null;
  return days === 0 ? 'Added today' : `Added ${days}d ago`;
}

function Highlight({ text, query }) {
  return highlightParts(text, query).map((part, i) => (
    part.match ? <mark key={i} className="ryc-mark">{part.text}</mark> : <React.Fragment key={i}>{part.text}</React.Fragment>
  ));
}

/**
 * variant 'reviews' swaps the rating chip for a "★ 4.2 · 18 reviews" line.
 * showFlags adds the "missing info" and "added Nd ago" chips used on search results.
 * court.distance is in metres, as /courts/search returns it.
 */
export default function CourtCard({ court, query = '', variant = 'rating', showFlags = false }) {
  const reviewCount = Number(court.review_count) || 0;
  const missing = showFlags ? countMissingFields(court) : 0;
  const pending = showFlags && court.verification_status === 'pending';
  const added = showFlags ? addedLabel(court.created_at) : null;
  const distance = typeof court.distance === 'number' ? formatDistanceMiles(court.distance / 1000) : '';

  return (
    <Link to={`/courts/${court.id}`} className="court-tile">
      <div className="court-tile__head">
        <h3 className="court-tile__title"><Highlight text={court.name} query={query} /></h3>
        {variant !== 'reviews' && <RatingChip average={court.average_rating} count={reviewCount} size="sm" />}
      </div>

      <div className="court-tile__chips">
        <span className="ryc-chip">
          <Highlight text={formatSportTypes(court.sport_types || court.sport_type, 'Sports court')} query={query} />
        </span>
        {distance && <span className="ryc-chip ryc-chip--info">{distance} away</span>}
        {(missing > 0 || pending) && (
          <span className="ryc-chip ryc-chip--warn" title="Help complete this court's info">
            {missing > 0 ? `${missing} missing` : 'Needs verification'}
          </span>
        )}
        {added && <span className="ryc-chip">{added}</span>}
      </div>

      <p className="court-tile__meta">
        {variant === 'reviews'
          ? (reviewCount
            ? <><span className="court-tile__star" aria-hidden="true">★</span> {formatRating(court.average_rating)} · {pluralize(reviewCount, 'review')}</>
            : 'No reviews yet')
          : `${formatCourtCount(court.court_count)} · ${formatSurface(court.surface_type, 'Unknown surface')}`}
      </p>
      <p className="court-tile__address">
        <Highlight text={court.address || court.location || 'Address not available'} query={query} />
      </p>
    </Link>
  );
}
