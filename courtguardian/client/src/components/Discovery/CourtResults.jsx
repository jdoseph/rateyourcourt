import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import addedLabel from './addedLabel';
import { StateBlock } from '../ui';
import { countMissingFields, formatLighting, formatSurface, isMissingValue, pluralize } from '../../utils/courtFormat';

const PREVIEW_COUNT = 5;
const LIGHTS = { Available: 'Lights', 'Not Available': 'No lights' };

function CourtRow({ court }) {
  const missing = countMissingFields(court);
  const added = addedLabel(court.created_at);
  const facts = [
    formatSurface(court.surface_type),
    isMissingValue(court.court_count) ? null : pluralize(court.court_count, 'court'),
    LIGHTS[formatLighting(court.lighting)],
  ].filter((f) => f && f !== 'Unknown');
  const notes = [added, missing > 0 && `${pluralize(missing, 'detail')} missing`].filter(Boolean);
  const body = (
    <>
      <div className="disc-row__main">
        <span className="disc-row__name">{court.name}</span>
        <span className="ryc-meta">{court.address}</span>
        {facts.length > 0 && <span className="ryc-meta">{facts.join(' · ')}</span>}
      </div>
      <div className="disc-row__side">
        {court.google_rating && <span className="ryc-num" title="Google rating">{court.google_rating}</span>}
        {notes.map((n) => <span key={n} className="ryc-meta">{n}</span>)}
      </div>
    </>
  );

  return (
    <li>
      {court.id
        ? <Link to={`/courts/${court.id}`} className="ryc-row">{body}</Link>
        : <div className="ryc-row">{body}</div>}
    </li>
  );
}

/** Search or discovery results with optional stats and a show-all toggle. */
export default function CourtResults({ title, results }) {
  const [showAll, setShowAll] = useState(false);
  const courts = results?.courts || [];
  const stats = results?.stats;
  const visible = showAll ? courts : courts.slice(0, PREVIEW_COUNT);

  return (
    <section className="disc-results" aria-live="polite">
      <div className="disc-results__head">
        <h3>{title}</h3>
        {stats && (
          <dl className="disc-stats ryc-meta">
            <div><dt>Found</dt><dd className="ryc-num">{stats.total ?? courts.length}</dd></div>
            {stats.new !== undefined && <div><dt>New</dt><dd className="ryc-num">{stats.new}</dd></div>}
            {stats.duplicates !== undefined && <div><dt>Already known</dt><dd className="ryc-num">{stats.duplicates}</dd></div>}
          </dl>
        )}
      </div>

      {courts.length === 0 ? (
        <StateBlock headingLevel={4} title="No courts found" message="No courts found in this area. Try a larger search radius." />
      ) : (
        <>
          <ul className="ryc-list">
            {visible.map((court, i) => <CourtRow key={court.id || `${court.name}-${i}`} court={court} />)}
          </ul>
          {courts.length > PREVIEW_COUNT && (
            <button type="button" className="ryc-btn ryc-btn--text" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show less' : `Show all ${courts.length} courts`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
