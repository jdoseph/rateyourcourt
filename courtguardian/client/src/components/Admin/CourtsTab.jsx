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
    <div className="admin-tab">
      <div className="admin-tab__head">
        <h3>Courts</h3>
        <p className="ryc-meta">Search, view and remove courts in the database.</p>
      </div>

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
          headingLevel={4}
          title="Could not load courts"
          action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {(status === 'ready' || status === 'more') && courts.length === 0 && (
        <StateBlock headingLevel={4} title="No courts found" message="Try a different search or sport." />
      )}

      {(status === 'ready' || status === 'more') && courts.length > 0 && (
        <>
          <p className="ryc-meta" aria-live="polite">
            Showing <span className="ryc-num">{courts.length}</span>{total !== null && <> of <span className="ryc-num">{total}</span></>} courts
          </p>
          <div className="admin-scroll">
            <table className="ryc-table admin-table admin-table--courts">
              <thead>
                <tr>
                  <th scope="col">Court</th>
                  <th scope="col">Sports</th>
                  <th scope="col">Surface</th>
                  <th scope="col" className="num">Courts</th>
                  <th scope="col" className="num">Rating</th>
                  <th scope="col" className="num">Reviews</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {courts.map((court) => (
                  <tr key={court.id}>
                    <td>
                      <span className="admin-table__name">{court.name}</span>
                      <span className="ryc-meta">{court.address || 'No address'}</span>
                    </td>
                    <td>{formatSportTypes(court.sport_types)}</td>
                    <td>{formatSurface(court.surface_type)}</td>
                    <td className="num ryc-num">{court.court_count ? <>{court.court_count}<span className="admin-table__unit"> courts</span></> : '—'}</td>
                    <td className="num"><RatingChip average={court.average_rating} count={court.review_count} size="sm" /></td>
                    <td className="num ryc-num">{court.review_count || 0}</td>
                    <td className="admin-table__actions">
                      <Link to={`/courts/${court.id}`} target="_blank" rel="noopener noreferrer" className="ryc-btn ryc-btn--text">
                        View<span className="visually-hidden"> {court.name} (opens in a new tab)</span>
                      </Link>
                      <button type="button" className="ryc-btn ryc-btn--danger" onClick={() => setPendingDelete(court)}>
                        Delete<span className="visually-hidden"> {court.name}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasMore && (
            <button type="button" className="ryc-btn ryc-btn--ghost admin-more" onClick={loadMore} disabled={status === 'more'}>
              {status === 'more' ? 'Loading…' : 'Load more courts'}
            </button>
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
