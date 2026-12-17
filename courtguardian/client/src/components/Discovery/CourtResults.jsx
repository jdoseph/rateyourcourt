import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import addedLabel from './addedLabel';
import { countMissingFields, formatLighting, formatSurface, isMissingValue, pluralize } from '../../utils/courtFormat';

const PREVIEW_COUNT = 5;

function Value({ children }) {
  return children === 'Unknown' ? <span className="disc-unknown">Unknown</span> : children;
}

function CourtRow({ court }) {
  const missing = countMissingFields(court);
  const added = addedLabel(court.created_at);
  const body = (
    <>
      <div className="disc-result__head">
        <h4 className="disc-result__name">{court.name}</h4>
        <div className="disc-result__chips">
          {added && <span className="ryc-chip ryc-chip--info">{added}</span>}
          {missing > 0 && (
            <span className="ryc-chip ryc-chip--warn" title="Help us complete this court's info">
              {pluralize(missing, 'detail')} missing
            </span>
          )}
        </div>
      </div>
      <p className="disc-result__address">
        <i className="bi bi-geo-alt" aria-hidden="true" /> {court.address}
      </p>
      <dl className="disc-result__facts">
        <div><dt>Surface</dt><dd><Value>{formatSurface(court.surface_type)}</Value></dd></div>
        <div><dt>Courts</dt><dd><Value>{isMissingValue(court.court_count) ? 'Unknown' : court.court_count}</Value></dd></div>
        <div><dt>Lighting</dt><dd><Value>{formatLighting(court.lighting)}</Value></dd></div>
        {court.google_rating && <div><dt>Google rating</dt><dd>{court.google_rating}</dd></div>}
      </dl>
    </>
  );

  return court.id
    ? <Link to={`/courts/${court.id}`} className="disc-result disc-result--link">{body}</Link>
    : <div className="disc-result">{body}</div>;
}

/** Search or discovery results with optional stats and a show-all toggle. */
export default function CourtResults({ title, results }) {
  const [showAll, setShowAll] = useState(false);
  const courts = results?.courts || [];
  const stats = results?.stats;
  const visible = showAll ? courts : courts.slice(0, PREVIEW_COUNT);

  return (
    <section className="disc-results" aria-live="polite">
      <h3 className="disc-results__title">{title}</h3>

      {stats && (
        <dl className="disc-stats">
          <div><dt>Total found</dt><dd>{stats.total ?? courts.length}</dd></div>
          {stats.new !== undefined && <div><dt>New courts</dt><dd>{stats.new}</dd></div>}
          {stats.duplicates !== undefined && <div><dt>Already known</dt><dd>{stats.duplicates}</dd></div>}
        </dl>
      )}

      {courts.length === 0 ? (
        <p className="disc-results__empty">No courts found in this area. Try a larger search radius.</p>
      ) : (
        <div className="disc-results__list">
          {visible.map((court, i) => <CourtRow key={court.id || `${court.name}-${i}`} court={court} />)}
          {courts.length > PREVIEW_COUNT && (
            <button type="button" className="ryc-btn ryc-btn--secondary disc-results__more" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show less' : `Show all ${courts.length} courts`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
