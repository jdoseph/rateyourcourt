import React, { Suspense, lazy, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RatingChip } from '../ui';
import { useToast } from '../../context/ToastContext';

// The map is decorative: if its chunk fails to load (offline, stale deploy), render nothing instead of crashing the page.
const CourtMap = lazy(() => import('../Map/CourtMap').catch(() => ({ default: () => null })));

function directionsUrl(court) {
  const hasCoords = court.latitude != null && court.longitude != null;
  const query = court.address || (hasCoords ? `${court.latitude},${court.longitude}` : '');
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
}

export default function CourtHeader({ court, canSave, isSaved, saving, onToggleSave }) {
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const mapsUrl = directionsUrl(court);
  const reviewCount = Number(court.review_count) || 0;
  const mapCourts = useMemo(() => [court], [court]); // stable, so the map is not rebuilt on every render

  const copy = async (text, successMessage) => {
    try {
      await navigator.clipboard.writeText(text);
      showSuccess(successMessage);
    } catch {
      showError('Could not copy. Please copy it manually.');
    }
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: court.name, text: court.address || court.name, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // user closed the share sheet
      }
    }
    copy(url, 'Link copied to clipboard');
  };

  // Go back to the results the user came from (keeps their query); fall back to /search on a direct visit.
  const back = (e) => {
    if (window.history.state?.idx > 0) {
      e.preventDefault();
      navigate(-1);
    }
  };

  return (
    <header className="court-header">
      <Link className="court-header__back ryc-meta" to="/search" onClick={back}>← Search</Link>
      <div className="ryc-card court-header__card">
      <div className="court-header__top">
        <div className="court-header__info">
          <h1 className="court-header__title">{court.name}</h1>
          {court.address && <p className="court-header__address">{court.address}</p>}
        </div>
        <p className="court-header__rating">
          <RatingChip average={court.average_rating} count={court.review_count} size="lg" />
          {reviewCount > 0 && <span className="ryc-meta"><span className="ryc-num">{reviewCount}</span>{reviewCount === 1 ? ' review' : ' reviews'}</span>}
        </p>
      </div>

      <div className="court-header__actions">
        {mapsUrl && (
          <a className="ryc-btn ryc-btn--ghost" href={mapsUrl} target="_blank" rel="noopener noreferrer">
            Directions<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
        {court.address && (
          <button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => copy(court.address, 'Address copied')}>Copy address</button>
        )}
        <button type="button" className="ryc-btn ryc-btn--ghost" onClick={share}>Share</button>
        {canSave && (
          <button
            type="button"
            className="ryc-btn ryc-btn--ghost"
            aria-pressed={isSaved}
            aria-busy={saving}
            disabled={saving}
            onClick={onToggleSave}
          >
            {isSaved ? 'Saved' : 'Save'}
          </button>
        )}
      </div>
      </div>

      <Suspense fallback={null}>
        <CourtMap courts={mapCourts} isStatic label={`Map showing ${court.name}`} />
      </Suspense>
    </header>
  );
}
