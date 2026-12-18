import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatSportTypes } from '../../utils/courtFormat';
import { StateBlock } from '../ui';
import ConfirmDialog from './ConfirmDialog';
import useProcessing from './useProcessing';

// Approval creates a court, and a court needs coordinates (older suggestions may lack them).
const hasCoords = (s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude);

export default function SuggestionsTab() {
  const { showSuccess, showError } = useToast();
  const { isProcessing, run } = useProcessing();
  const [suggestions, setSuggestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [rejecting, setRejecting] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    apiFetch('/discovery/admin/suggestions?status=pending&limit=100', { signal: controller.signal })
      .then((data) => {
        setSuggestions(data?.suggestions || []);
        setTotal(data?.pagination?.total ?? data?.suggestions?.length ?? 0);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [reloadKey]);

  const review = (suggestion, decision) => run(suggestion.id, async () => {
    try {
      await apiFetch(`/discovery/admin/suggestions/${suggestion.id}`, {
        method: 'PATCH',
        body: { status: decision, createCourt: decision === 'approved' },
      });
      setSuggestions((list) => list.filter((s) => s.id !== suggestion.id));
      setTotal((n) => Math.max(0, n - 1));
      showSuccess(decision === 'approved' ? `"${suggestion.name}" approved and added as a court.` : `"${suggestion.name}" rejected.`);
    } catch (err) {
      showError(err.message || 'Failed to review suggestion');
    }
  });

  const confirmReject = async () => {
    await review(rejecting, 'rejected');
    setRejecting(null);
  };

  return (
    <div className="admin-tab">
      <div className="admin-tab__head">
        <h3>Court suggestions <span className="ryc-num admin-count">{total}</span></h3>
        <p className="ryc-meta">Review and approve courts that users suggested.</p>
      </div>

      {status === 'loading' && <StateBlock variant="loading" message="Loading suggestions…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          headingLevel={4}
          title="Could not load suggestions"
          action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {status === 'ready' && suggestions.length === 0 && (
        <StateBlock headingLevel={4} title="All caught up" message="No pending court suggestions to review." />
      )}

      {status === 'ready' && suggestions.length > 0 && (
        <ul className="ryc-list">
          {suggestions.map((s) => {
            const busy = isProcessing(s.id);
            return (
              <li key={s.id} className="ryc-row admin-item" aria-busy={busy}>
                <div className="admin-item__body">
                  <h4 className="admin-item__title">{s.name}</h4>
                  <p className="ryc-meta">{s.address}</p>
                  <p className="ryc-meta">
                    {hasCoords(s)
                      ? <a className="ryc-num" href={`https://www.google.com/maps/search/?api=1&query=${s.latitude},${s.longitude}`} target="_blank" rel="noopener noreferrer">{s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}</a>
                      : 'No location. A court cannot be created from this suggestion.'}
                  </p>
                  <p className="ryc-meta">
                    {formatSportTypes(s.sport_type ?? s.sport_types)} · by {s.suggested_by_username || 'unknown'} · <span className="ryc-num">{new Date(s.created_at).toLocaleDateString()}</span>
                  </p>
                  {s.description && <p className="admin-item__text">{s.description}</p>}
                  {s.contact_info && <p className="ryc-meta">Contact: {s.contact_info}</p>}
                </div>
                <div className="admin-actions">
                  <button type="button" className="ryc-btn ryc-btn--text" disabled={busy} onClick={() => setRejecting(s)}>
                    Reject
                  </button>
                  <button type="button" className="ryc-btn" disabled={busy || !hasCoords(s)} onClick={() => review(s, 'approved')}>
                    {busy ? 'Working…' : 'Approve & create court'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        show={Boolean(rejecting)}
        title="Reject suggestion?"
        confirmLabel="Reject"
        danger
        busy={rejecting ? isProcessing(rejecting.id) : false}
        onConfirm={confirmReject}
        onCancel={() => setRejecting(null)}
      >
        {rejecting && <p className="mb-0">"{rejecting.name}" will be marked as rejected and no court will be created.</p>}
      </ConfirmDialog>
    </div>
  );
}
