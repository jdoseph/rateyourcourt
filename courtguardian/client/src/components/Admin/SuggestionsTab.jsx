import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatSportTypes } from '../../utils/courtFormat';
import { StateBlock } from '../ui';
import ConfirmDialog from './ConfirmDialog';
import useProcessing from './useProcessing';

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
    <div>
      <h3 className="admin-tab__title">Court suggestions ({total})</h3>
      <p className="admin-tab__intro">Review and approve user-submitted court suggestions.</p>

      {status === 'loading' && <StateBlock variant="loading" message="Loading suggestions…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          title="Could not load suggestions"
          action={<button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {status === 'ready' && suggestions.length === 0 && (
        <StateBlock title="All caught up" message="No pending court suggestions to review." />
      )}

      {status === 'ready' && suggestions.length > 0 && (
        <ul className="admin-list">
          {suggestions.map((s) => {
            const busy = isProcessing(s.id);
            return (
              <li key={s.id} className="ryc-card admin-item" aria-busy={busy}>
                <div className="admin-item__head">
                  <div>
                    <h4 className="admin-item__title">{s.name}</h4>
                    <p className="admin-item__sub"><i className="bi bi-geo-alt" aria-hidden="true" /> {s.address}</p>
                  </div>
                  <span className="ryc-chip ryc-chip--warn">Pending</span>
                </div>
                <dl className="admin-meta">
                  <div><dt>Sport</dt><dd>{formatSportTypes(s.sport_type ?? s.sport_types)}</dd></div>
                  <div><dt>Suggested by</dt><dd>{s.suggested_by_username || 'Unknown'}</dd></div>
                  <div><dt>Date</dt><dd>{new Date(s.created_at).toLocaleDateString()}</dd></div>
                </dl>
                {s.description && <p className="admin-item__text"><strong>Description:</strong> {s.description}</p>}
                {s.contact_info && <p className="admin-item__text"><strong>Contact:</strong> {s.contact_info}</p>}
                <div className="admin-actions">
                  <button type="button" className="ryc-btn ryc-btn--secondary" disabled={busy} onClick={() => setRejecting(s)}>
                    Reject
                  </button>
                  <button type="button" className="ryc-btn ryc-btn--primary" disabled={busy} onClick={() => review(s, 'approved')}>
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
