import React from 'react';
import { Link } from 'react-router-dom';
import { RatingChip } from '../ui';
import {
  countMissingFields, formatCourtCount, formatDistanceMiles, formatOpenStatus, formatSportTypes, formatSurface, highlightParts, isMissingValue,
} from '../../utils/courtFormat';
import './CourtCard.css';

function Highlight({ text, query }) {
  return highlightParts(text, query).map((part, i) => (
    part.match ? <mark key={i} className="ryc-mark">{part.text}</mark> : <React.Fragment key={i}>{part.text}</React.Fragment>
  ));
}

/**
 * One court as a list row (home lists and search results); the whole row is the link.
 * rank: optional ordinal shown on ranked lists. showFlags adds the "missing info" note on search results.
 * court.distance is in metres, as /courts/search returns it.
 */
export default function CourtCard({ court, query = '', rank, showFlags = false }) {
  const reviewCount = Number(court.review_count) || 0;
  const missing = showFlags ? countMissingFields(court) : 0;
  const pending = showFlags && court.verification_status === 'pending';
  const openStatus = formatOpenStatus(court.opening_hours);
  const distance = typeof court.distance === 'number' ? formatDistanceMiles(court.distance / 1000) : '';
  const details = [
    formatSportTypes(court.sport_types || court.sport_type, 'Sports court'),
    formatSurface(court.surface_type, ''),
    !isMissingValue(court.court_count) && formatCourtCount(court.court_count),
  ].filter(Boolean).join(' · ');

  return (
    <Link to={`/courts/${court.id}`} className={`ryc-row court-row${rank ? ' court-row--ranked' : ''}`}>
      {rank && <span className="court-row__rank ryc-num" aria-hidden="true">{rank}</span>}
      <div className="court-row__main">
        <h3 className="court-row__name"><Highlight text={court.name} query={query} /></h3>
        <p className="court-row__details">
          <Highlight text={details} query={query} />
        </p>
        {(missing > 0 || pending) && (
          <span className="ryc-chip court-row__flag">{missing > 0 ? `${missing} missing` : 'Needs verification'}</span>
        )}
        <p className="ryc-meta court-row__address">
          <Highlight text={court.address || court.location || 'Address not available'} query={query} />
        </p>
      </div>
      <div className="court-row__side">
        <RatingChip average={court.average_rating} count={reviewCount} />
        {reviewCount > 0 && (
          <span className="ryc-meta"><span className="ryc-num">{reviewCount}</span> {reviewCount === 1 ? 'review' : 'reviews'}</span>
        )}
        {court.busy_now && <span className="ryc-meta court-row__busy">Busy now</span>}
        {openStatus && <span className="ryc-meta">{openStatus}</span>}
        {distance && <span className="ryc-meta"><span className="ryc-num">{distance.replace(' mi', '')}</span> mi away</span>}
      </div>
    </Link>
  );
}
