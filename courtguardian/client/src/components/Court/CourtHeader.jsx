import React, { Suspense, lazy, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RatingChip } from '../ui';
import { useToast } from '../../context/ToastContext';

// The map is decorative: if its chunk fails to load (offline, stale deploy), render nothing instead of crashing the page.
const CourtMap = lazy(() => import('../Map/CourtMap').catch(() => ({ default: () => null })));

// 20px stroke icons for the icon-only actions (the button's aria-label carries the name).
const Icon = ({ d }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
);
const SHARE = 'M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6';
const COPY = 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1';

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
          {court.address && (
            <p className="court-header__address">
              <span>{court.address}</span>
              <button type="button" className="ryc-btn ryc-btn--icon court-header__copy" aria-label="Copy address" title="Copy address" onClick={() => copy(court.address, 'Address copied')}>
                <Icon d={COPY} />
              </button>
            </p>
          )}
        </div>
        <p className="court-header__rating">
          <RatingChip average={court.average_rating} count={court.review_count} size="lg" />
          {reviewCount > 0 && <span className="ryc-meta"><span className="ryc-num">{reviewCount}</span>{reviewCount === 1 ? ' review' : ' reviews'}</span>}
        </p>
      </div>

      <div className="court-header__actions">
        {mapsUrl && (
          <a className="ryc-btn court-header__grow" href={mapsUrl} target="_blank" rel="noopener noreferrer">
            Directions<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        )}
        {canSave && (
          <button
            type="button"
            className="ryc-btn ryc-btn--ghost court-header__grow"
            aria-pressed={isSaved}
            aria-busy={saving}
            disabled={saving}
            onClick={onToggleSave}
          >
            {isSaved ? 'Saved' : 'Save'}
          </button>
        )}
        <button type="button" className="ryc-btn ryc-btn--ghost court-header__share" aria-label="Share" title="Share" onClick={share}>
          <Icon d={SHARE} />
        </button>
      </div>
      </div>

      <Suspense fallback={null}>
        <CourtMap courts={mapCourts} isStatic label={`Map showing ${court.name}`} />
      </Suspense>
    </header>
  );
}
