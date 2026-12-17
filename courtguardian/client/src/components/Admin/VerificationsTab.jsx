import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import { fieldLabel, formatSportTypes, parseList } from '../../utils/courtFormat';
import { StateBlock } from '../ui';
import StatCard from './StatCard';
import useProcessing from './useProcessing';

function displayValue(field, value) {
  if (value === null || value === undefined || value === '') return null;
  if (field === 'sport_types') return formatSportTypes(value);
  if (Array.isArray(value)) return parseList(value).join(', ');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

// stats/onReviewed come from AdminPanel so the tab label count stays in sync.
export default function VerificationsTab({ stats, onReviewed }) {
  const { showSuccess, showError } = useToast();
  const { isProcessing, run } = useProcessing();
  const [verifications, setVerifications] = useState([]);
  const [status, setStatus] = useState('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    apiFetch('/verifications/admin/pending', { signal: controller.signal })
      .then((data) => {
        setVerifications(data?.pendingVerifications || []);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [reloadKey]);

  const review = (v, action) => run(v.id, async () => {
    try {
      await apiFetch(`/verifications/admin/${v.id}`, { method: 'PATCH', body: { action } });
      setVerifications((list) => list.filter((item) => item.id !== v.id));
      onReviewed();
      showSuccess(action === 'approve' ? `${fieldLabel(v.field_name)} updated for ${v.court_name}.` : 'Verification rejected.');
    } catch (err) {
      showError(err.message || 'Failed to review verification');
    }
  });

  return (
    <div className="admin-tab">
      <div className="admin-tab__head">
        <h3>Data verification <span className="ryc-num admin-count">{verifications.length}</span></h3>
        <p className="ryc-meta">Review corrections and additions users submitted for court details.</p>
      </div>

      <dl className="admin-stats">
        <StatCard label="Pending reviews" value={stats?.pending} />
        <StatCard label="Total submissions" value={stats?.total} />
        <StatCard label="Courts missing data" value={stats?.courtsNeedingData} />
      </dl>

      {status === 'loading' && <StateBlock variant="loading" message="Loading verifications…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          headingLevel={4}
          title="Could not load verifications"
          action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {status === 'ready' && verifications.length === 0 && (
        <StateBlock headingLevel={4} title="All caught up" message="No pending data verifications to review." />
      )}

      {status === 'ready' && verifications.length > 0 && (
        <ul className="ryc-list">
          {verifications.map((v) => {
            const busy = isProcessing(v.id);
            const oldValue = displayValue(v.field_name, v.old_value);
            return (
              <li key={v.id} className="ryc-row admin-item" aria-busy={busy}>
                <div className="admin-item__body">
                  <h4 className="admin-item__title">{v.court_name}</h4>
                  <p className="ryc-meta">{v.court_address}</p>
                  <p className="ryc-meta">
                    {fieldLabel(v.field_name)} · by {v.contributor_name || 'anonymous'} · <span className="ryc-num">{new Date(v.created_at).toLocaleDateString()}</span>
                  </p>
                  <dl className="admin-diff">
                    <div>
                      <dt className="ryc-label">Current</dt>
                      <dd className="admin-diff__old">{oldValue ?? 'None'}</dd>
                    </div>
                    <div>
                      <dt className="ryc-label">Suggested</dt>
                      <dd className="admin-diff__new">{displayValue(v.field_name, v.new_value) ?? '—'}</dd>
                    </div>
                    {v.notes && <div><dt className="ryc-label">Notes</dt><dd>{v.notes}</dd></div>}
                  </dl>
                </div>
                <div className="admin-actions">
                  <button type="button" className="ryc-btn ryc-btn--text" disabled={busy} onClick={() => review(v, 'reject')}>
                    Reject
                  </button>
                  <button type="button" className="ryc-btn" disabled={busy} onClick={() => review(v, 'approve')}>
                    {busy ? 'Working…' : 'Approve & update'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
