import React from 'react';
import { RatingChip } from '../ui';
import { useToast } from '../../context/ToastContext';
import { countMissingFields, pluralize } from '../../utils/courtFormat';

function directionsUrl(court) {
  const hasCoords = court.latitude != null && court.longitude != null;
  const query = court.address || (hasCoords ? `${court.latitude},${court.longitude}` : '');
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
}

export default function CourtHeader({ court, canSave, isSaved, saving, onToggleSave }) {
  const { showSuccess, showError } = useToast();
  const missing = countMissingFields(court);
  const needsVerification = missing > 0 || court.verification_status === 'pending';
  const mapsUrl = directionsUrl(court);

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

  return (
    <header className="ryc-card court-header">
      <div className="court-header__top">
        <div className="court-header__info">
          <h1 className="court-header__title">{court.name}</h1>
          {court.address && (
            <p className="court-header__address">
              <i className="bi bi-geo-alt" aria-hidden="true" /> {court.address}
            </p>
          )}
          {needsVerification && (
            <p className="court-header__verify">
              <span className="ryc-chip ryc-chip--warn">
                <i className="bi bi-exclamation-triangle" aria-hidden="true" />
                {missing > 0 ? `${pluralize(missing, 'field')} missing` : 'Needs verification'}
              </span>
              <a href="#verify">Help complete this court</a>
            </p>
          )}
        </div>
        <div className="court-header__rating">
          <RatingChip average={court.average_rating} count={court.review_count} size="lg" />
          <span className="court-header__rating-count">
            {Number(court.review_count) > 0 ? `from ${pluralize(court.review_count, 'review')}` : 'No reviews yet'}
          </span>
        </div>
      </div>

      <div className="court-header__actions">
        {canSave && (
          <button
            type="button"
            className={`ryc-btn ${isSaved ? 'ryc-btn--primary' : 'ryc-btn--secondary'}`}
            aria-pressed={isSaved}
            aria-busy={saving}
            disabled={saving}
            onClick={onToggleSave}
          >
            <i className={`bi ${isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}`} aria-hidden="true" />
            {isSaved ? 'Saved' : 'Save'}
          </button>
        )}
        {mapsUrl && (
          <a className="ryc-btn ryc-btn--secondary" href={mapsUrl} target="_blank" rel="noopener noreferrer">
            <i className="bi bi-sign-turn-right" aria-hidden="true" />
            Get directions
            <span className="visually-hidden">(opens in a new tab)</span>
          </a>
        )}
        {court.address && (
          <button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => copy(court.address, 'Address copied')}>
            <i className="bi bi-clipboard" aria-hidden="true" />
            Copy address
          </button>
        )}
        <button type="button" className="ryc-btn ryc-btn--ghost" onClick={share}>
          <i className="bi bi-share" aria-hidden="true" />
          Share
        </button>
      </div>
    </header>
  );
}
