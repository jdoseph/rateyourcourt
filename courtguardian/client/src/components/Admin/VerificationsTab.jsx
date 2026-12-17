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
    <div>
      <h3 className="admin-tab__title">Data verification ({verifications.length})</h3>
      <p className="admin-tab__intro">Review user-submitted corrections and additions to court data.</p>

      <dl className="admin-stats">
        <StatCard label="Pending reviews" value={stats?.pending} tone="warn" />
        <StatCard label="Total submissions" value={stats?.total} tone="good" />
        <StatCard label="Courts missing data" value={stats?.courtsNeedingData} tone="bad" />
      </dl>

      {status === 'loading' && <StateBlock variant="loading" message="Loading verifications…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          title="Could not load verifications"
          action={<button type="button" className="ryc-btn ryc-btn--secondary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {status === 'ready' && verifications.length === 0 && (
        <StateBlock title="All caught up" message="No pending data verifications to review." />
      )}

      {status === 'ready' && verifications.length > 0 && (
        <ul className="admin-list">
          {verifications.map((v) => {
            const busy = isProcessing(v.id);
            const oldValue = displayValue(v.field_name, v.old_value);
            return (
              <li key={v.id} className="ryc-card admin-item" aria-busy={busy}>
                <div className="admin-item__head">
                  <div>
                    <h4 className="admin-item__title">{v.court_name}</h4>
                    <p className="admin-item__sub"><i className="bi bi-geo-alt" aria-hidden="true" /> {v.court_address}</p>
                  </div>
                  <span className="ryc-chip ryc-chip--warn">{v.verification_type}</span>
                </div>
                <dl className="admin-meta">
                  <div><dt>Field</dt><dd>{fieldLabel(v.field_name)}</dd></div>
                  <div><dt>By</dt><dd>{v.contributor_name || 'Anonymous'}</dd></div>
                  <div><dt>Date</dt><dd>{new Date(v.created_at).toLocaleDateString()}</dd></div>
                </dl>
                <dl className="admin-diff">
                  <div>
                    <dt>Current value</dt>
                    <dd className={oldValue ? '' : 'admin-diff__empty'}>{oldValue ?? 'None (missing data)'}</dd>
                  </div>
                  <div>
                    <dt>Suggested value</dt>
                    <dd className="admin-diff__new">{displayValue(v.field_name, v.new_value) ?? '—'}</dd>
                  </div>
                  {v.notes && <div><dt>Notes</dt><dd>{v.notes}</dd></div>}
                </dl>
                <div className="admin-actions">
                  <button type="button" className="ryc-btn ryc-btn--secondary" disabled={busy} onClick={() => review(v, 'reject')}>
                    Reject
                  </button>
                  <button type="button" className="ryc-btn ryc-btn--primary" disabled={busy} onClick={() => review(v, 'approve')}>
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
