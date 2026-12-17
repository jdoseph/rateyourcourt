import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmationModal from './ConfirmationModal';
import { RatingChip, StateBlock } from '../ui';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import {
  formatCourtCount, formatSportTypes, formatSurface, isMissingValue, parseSportTypes, pluralize,
} from '../../utils/courtFormat';
import { formatDate } from './formatDate';
import './Profile.css';

// The saved-courts query only returns these verifiable fields.
const CHECKED_FIELDS = ['surface_type', 'court_count', 'lighting'];

const SORTERS = {
  date: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  name: (a, b) => a.name.localeCompare(b.name),
  rating: (a, b) => Number(b.average_rating) - Number(a.average_rating),
  sport: (a, b) => formatSportTypes(a.sport_types).localeCompare(formatSportTypes(b.sport_types)),
};

export default function SavedCourts() {
  const { showSuccess, showError } = useToast();
  const [courts, setCourts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [sortBy, setSortBy] = useState('date');
  const [sport, setSport] = useState('');
  const [courtToRemove, setCourtToRemove] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const load = useCallback(async (signal) => {
    setStatus('loading');
    try {
      const data = await apiFetch('/users/saved-courts', { signal });
      setCourts(data?.savedCourts || []);
      setStatus('ready');
    } catch (err) {
      if (err.name !== 'AbortError') setStatus('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const sports = useMemo(
    () => [...new Set(courts.flatMap((c) => parseSportTypes(c.sport_types)))].sort(),
    [courts]
  );

  const visible = useMemo(
    () => courts
      .filter((c) => !sport || parseSportTypes(c.sport_types).includes(sport))
      .sort(SORTERS[sortBy]),
    [courts, sport, sortBy]
  );

  const handleRemove = async (court) => {
    setRemovingId(court.id);
    try {
      await apiFetch(`/users/saved-courts/${court.id}`, { method: 'DELETE' });
      setCourts((list) => list.filter((c) => c.id !== court.id));
      showSuccess(`Removed "${court.name}" from saved courts.`);
    } catch {
      showError('Could not remove the court. Please try again.');
    } finally {
      setRemovingId(null);
    }
  };

  const findCourts = <Link className="ryc-btn ryc-btn--primary" to="/search?show=all">Browse courts</Link>;

  return (
    <div>
      <div className="pf-section-head">
        <h2 className="pf-section-title">Saved courts</h2>
        {status === 'ready' && courts.length > 1 && (
          <div className="pf-inline-sort">
            <label className="ryc-label" htmlFor="saved-sort">Sort by</label>
            <select id="saved-sort" className="ryc-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="date">Date saved</option>
              <option value="name">Court name</option>
              <option value="rating">Rating</option>
              <option value="sport">Sport</option>
            </select>
          </div>
        )}
      </div>

      {status === 'loading' && <StateBlock variant="loading" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          title="Couldn't load your saved courts"
          message="Check your connection and try again."
          action={<button type="button" className="ryc-btn ryc-btn--primary" onClick={() => load()}>Retry</button>}
        />
      )}
      {status === 'ready' && courts.length === 0 && (
        <StateBlock
          title="No saved courts yet"
          message="Save courts you like to find them quickly later."
          action={findCourts}
        />
      )}

      {status === 'ready' && courts.length > 0 && (
        <>
          {sports.length > 1 && (
            <div className="pf-filters" role="group" aria-label="Filter by sport">
              <button type="button" className="ryc-chip" aria-pressed={!sport} onClick={() => setSport('')}>All</button>
              {sports.map((s) => (
                <button type="button" key={s} className="ryc-chip" aria-pressed={sport === s} onClick={() => setSport(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          <ul className="pf-list">
            {visible.map((court) => {
              const missing = CHECKED_FIELDS.filter((f) => isMissingValue(court[f])).length;
              return (
                <li key={court.id} className="ryc-card pf-item">
                  <div className="pf-item__head">
                    <div>
                      <h3 className="pf-item__title"><Link to={`/courts/${court.id}`}>{court.name}</Link></h3>
                      <p className="pf-item__meta">Saved {formatDate(court.created_at)}</p>
                    </div>
                    <RatingChip average={court.average_rating} count={Number(court.review_count)} />
                  </div>
                  <div className="pf-item__chips">
                    {parseSportTypes(court.sport_types).map((s) => <span key={s} className="ryc-chip">{s}</span>)}
                    {missing > 0 && <span className="ryc-chip ryc-chip--warn">{missing} missing detail{missing === 1 ? '' : 's'}</span>}
                  </div>
                  <dl className="pf-item__facts">
                    <div><dt>Address</dt><dd>{court.address || 'Not available'}</dd></div>
                    <div><dt>Surface</dt><dd>{formatSurface(court.surface_type)}</dd></div>
                    <div><dt>Courts</dt><dd>{formatCourtCount(court.court_count)}</dd></div>
                    <div><dt>Reviews</dt><dd>{Number(court.review_count) || 0}</dd></div>
                  </dl>
                  <div className="pf-item__actions">
                    <button
                      type="button"
                      className="ryc-btn ryc-btn--secondary"
                      onClick={() => setCourtToRemove(court)}
                      disabled={removingId === court.id}
                    >
                      {removingId === court.id ? 'Removing…' : 'Remove'}
                    </button>
                    <Link className="ryc-btn ryc-btn--primary" to={`/courts/${court.id}`}>View court</Link>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="pf-count" role="status">
            {sport ? `${pluralize(visible.length, 'court')} for ${sport} · ` : ''}{pluralize(courts.length, 'saved court')}
          </p>
        </>
      )}

      <ConfirmationModal
        show={Boolean(courtToRemove)}
        onHide={() => setCourtToRemove(null)}
        onConfirm={() => handleRemove(courtToRemove)}
        title="Remove saved court"
        message={`Remove "${courtToRemove?.name}" from your saved courts?`}
        confirmText="Remove"
        type="danger"
      />
    </div>
  );
}
