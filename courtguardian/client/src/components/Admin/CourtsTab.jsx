import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import { formatSportTypes, formatSurface } from '../../utils/courtFormat';
import { RatingChip, StateBlock } from '../ui';
import ConfirmDialog from './ConfirmDialog';

const PAGE_SIZE = 100; // server max for GET /courts
const DEBOUNCE_MS = 300;

function filterParams(term, sport) {
  const params = new URLSearchParams();
  if (term) params.set('searchTerm', term);
  if (sport) params.set('sport_type', sport);
  return params;
}

export default function CourtsTab() {
  const id = useId();
  const { showSuccess, showError } = useToast();
  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const [sport, setSport] = useState('');
  const [courts, setCourts] = useState([]);
  const [total, setTotal] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error | more
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    const controller = new AbortController();
    const params = filterParams(term, sport);
    setStatus('loading');
    Promise.all([
      apiFetch(`/courts?${params}&limit=${PAGE_SIZE}`, { signal: controller.signal }),
      apiFetch(`/courts/count?${params}`, { signal: controller.signal }).catch((err) => {
        if (err.name === 'AbortError') throw err;
        return null; // the list still works without a total
      }),
    ])
      .then(([list, count]) => {
        setCourts(Array.isArray(list) ? list : []);
        setTotal(count?.total_count ?? null);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [term, sport, reloadKey]);

  const loadMore = async () => {
    setStatus('more');
    try {
      const params = filterParams(term, sport);
      const next = await apiFetch(`/courts?${params}&limit=${PAGE_SIZE}&offset=${courts.length}`);
      setCourts((list) => [...list, ...(Array.isArray(next) ? next : [])]);
    } catch (err) {
      showError(err.message || 'Failed to load more courts');
    } finally {
      setStatus('ready');
    }
  };

  const confirmDelete = async () => {
    const court = pendingDelete;
    setDeleting(true);
    try {
      await apiFetch(`/courts/${court.id}`, { method: 'DELETE' });
      setCourts((list) => list.filter((c) => c.id !== court.id));
      setTotal((n) => (n === null ? n : Math.max(0, n - 1)));
      showSuccess(`Court "${court.name}" deleted.`);
      setPendingDelete(null);
    } catch (err) {
      showError(err.message || 'Failed to delete court');
    } finally {
      setDeleting(false);
    }
  };

  const hasMore = total !== null ? courts.length < total : courts.length > 0 && courts.length % PAGE_SIZE === 0;

  return (
    <div>
      <h3 className="admin-tab__title">Court management</h3>
      <p className="admin-tab__intro">Search, view and remove courts in the database.</p>

      <form className="admin-filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-search`}>Search courts</label>
          <input
            id={`${id}-search`}
            type="search"
            className="ryc-input"
            placeholder="Name or address"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </div>
        <div className="ryc-field">
          <label className="ryc-label" htmlFor={`${id}-sport`}>Sport</label>
          <select id={`${id}-sport`} className="ryc-input" value={sport} onChange={(e) => setSport(e.target.value)}>
            <option value="">All sports</option>
            {ALLOWED_SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </form>

      {status === 'loading' && <StateBlock variant="loading" message="Loading courts…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          title="Could not load courts"
          action={<button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {(status === 'ready' || status === 'more') && courts.length === 0 && (
        <StateBlock title="No courts found" message="Try a different search or sport." />
      )}

      {(status === 'ready' || status === 'more') && courts.length > 0 && (
        <>
          <p className="admin-count" aria-live="polite">
            Showing {courts.length}{total !== null ? ` of ${total}` : ''} courts
          </p>
          <ul className="admin-list">
            {courts.map((court) => (
              <li key={court.id} className="ryc-card admin-item">
                <div className="admin-item__head">
                  <div>
                    <h4 className="admin-item__title">{court.name}</h4>
                    <p className="admin-item__sub">
                      <i className="bi bi-geo-alt" aria-hidden="true" /> {court.address || 'No address provided'}
                    </p>
                  </div>
                  <RatingChip average={court.average_rating} count={court.review_count} size="sm" />
                </div>
                <dl className="admin-meta">
                  <div><dt>Sports</dt><dd>{formatSportTypes(court.sport_types)}</dd></div>
                  <div><dt>Surface</dt><dd>{formatSurface(court.surface_type)}</dd></div>
                  <div><dt>Courts</dt><dd>{court.court_count || 'Unknown'}</dd></div>
                  <div><dt>Reviews</dt><dd>{court.review_count || 0}</dd></div>
                </dl>
                <div className="admin-actions">
                  <Link to={`/courts/${court.id}`} target="_blank" rel="noopener noreferrer" className="ryc-btn ryc-btn--secondary">
                    View court<span className="visually-hidden"> (opens in a new tab)</span>
                  </Link>
                  <button type="button" className="ryc-btn ryc-btn--danger" onClick={() => setPendingDelete(court)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {hasMore && (
            <div className="admin-more">
              <button type="button" className="ryc-btn ryc-btn--secondary" onClick={loadMore} disabled={status === 'more'}>
                {status === 'more' ? 'Loading…' : 'Load more courts'}
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        show={Boolean(pendingDelete)}
        title="Delete court?"
        confirmLabel="Delete court"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      >
        {pendingDelete && (
          <p className="mb-0">
            "{pendingDelete.name}" and all its reviews, photos and saved entries will be removed. This cannot be undone.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
