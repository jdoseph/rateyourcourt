import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmationModal from './ConfirmationModal';
import SavedCourtNote from './SavedCourtNote';
import { RatingChip, StateBlock } from '../ui';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import {
  distanceKm, formatCourtCount, formatDistanceMiles, formatSportTypes, formatSurface, isMissingValue, parseSportTypes, pluralize,
} from '../../utils/courtFormat';
import { formatDate } from './formatDate';
import './Profile.css';

// The saved-courts query only returns these verifiable fields.
const CHECKED_FIELDS = ['surface_type', 'court_count', 'lighting'];

const SORTERS = {
  date: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  nearest: (a, b) => a.km - b.km,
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
  const [noteId, setNoteId] = useState(null); // the court whose note is open for editing
  const [position, setPosition] = useState(null); // { lat, lng } once the viewer allows location
  const [locating, setLocating] = useState(false);
  const filtersRef = useRef(null);

  // Keep the selected sport pill centred in the scrolling filter strip.
  useEffect(() => {
    const list = filtersRef.current;
    const chip = list?.querySelector('[aria-pressed="true"]');
    if (chip) list.scrollLeft = chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2;
  }, [sport, status]);

  const changeSort = (value) => {
    if (value !== 'nearest' || position) return setSortBy(value);
    const fail = () => {
      setLocating(false);
      showError('Location unavailable, so courts stay sorted by recently saved.');
    };
    if (!navigator.geolocation) return fail();
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: coords.latitude, lng: coords.longitude });
        setSortBy('nearest');
        setLocating(false);
      },
      fail,
      { timeout: 10000, maximumAge: 300000 }
    );
  };

  const setNote = (id, note) => setCourts((list) => list.map((c) => (c.id === id ? { ...c, note } : c)));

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
      .map((c) => ({ ...c, km: position ? distanceKm(position.lat, position.lng, c.latitude, c.longitude) : null }))
      .sort(SORTERS[sortBy]),
    [courts, sport, sortBy, position]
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

  const findCourts = <Link className="ryc-btn" to="/search?show=all">Browse courts</Link>;

  return (
    <div>
      <div className="pf-section-head">
        <h2 className="pf-section-title">Saved courts</h2>
        {status === 'ready' && courts.length > 1 && (
          <div className="pf-inline-sort">
            <label className="ryc-meta" htmlFor="saved-sort">Sort by</label>
            <select id="saved-sort" className="pf-sort" value={sortBy} onChange={(e) => changeSort(e.target.value)} disabled={locating}>
              <option value="date">Recently saved</option>
              <option value="name">Name</option>
              <option value="nearest">{locating ? 'Finding you…' : 'Nearest'}</option>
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
          action={<button type="button" className="ryc-btn" onClick={() => load()}>Retry</button>}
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
            <ul className="ryc-tabs pf-filters" ref={filtersRef} aria-label="Filter by sport">
              <li><button type="button" aria-pressed={!sport} onClick={() => setSport('')}>All</button></li>
              {sports.map((s) => (
                <li key={s}><button type="button" aria-pressed={sport === s} onClick={() => setSport(s)}>{s}</button></li>
              ))}
            </ul>
          )}

          <ul className="ryc-list">
            {visible.map((court) => {
              const missing = CHECKED_FIELDS.filter((f) => isMissingValue(court[f])).length;
              const facts = [
                formatSportTypes(court.sport_types, ''),
                formatSurface(court.surface_type, ''),
                !isMissingValue(court.court_count) && formatCourtCount(court.court_count),
              ].filter(Boolean);
              return (
                <li key={court.id} className="ryc-row pf-item">
                  <div className="pf-item__main">
                    <h3 className="pf-item__title"><Link to={`/courts/${court.id}`}>{court.name}</Link></h3>
                    {facts.length > 0 && <p className="ryc-meta pf-item__meta">{facts.join(' · ')}</p>}
                    {court.address && <p className="ryc-meta pf-item__meta">{court.address}</p>}
                    <p className="ryc-meta pf-item__meta">
                      Saved {formatDate(court.created_at)}
                      {missing > 0 && <> · {pluralize(missing, 'missing detail')}</>}
                    </p>
                    <SavedCourtNote
                      key={noteId === court.id ? 'editing' : 'view'}
                      court={court}
                      editing={noteId === court.id}
                      onSaved={(note) => setNote(court.id, note)}
                      onClose={() => setNoteId(null)}
                    />
                  </div>
                  <div className="pf-item__side">
                    <RatingChip average={court.average_rating} count={Number(court.review_count)} />
                    {Number(court.review_count) > 0 && (
                      <span className="ryc-meta"><span className="ryc-num">{Number(court.review_count)}</span> {Number(court.review_count) === 1 ? 'review' : 'reviews'}</span>
                    )}
                    {court.km !== null && <span className="ryc-meta ryc-num">{formatDistanceMiles(court.km)}</span>}
                  </div>
                  <div className="pf-item__actions">
                    {noteId !== court.id && (
                      <button
                        type="button"
                        className="ryc-btn ryc-btn--text"
                        onClick={() => setNoteId(court.id)}
                        aria-label={`${court.note ? 'Edit' : 'Add'} note for ${court.name}`}
                      >
                        {court.note ? 'Edit note' : 'Add note'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="ryc-btn ryc-btn--text"
                      onClick={() => setCourtToRemove(court)}
                      disabled={removingId === court.id}
                      aria-label={`Remove ${court.name}`}
                    >
                      {removingId === court.id ? 'Removing…' : 'Remove'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="ryc-meta pf-count" role="status">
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
