import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StateBlock } from '../ui';
import { apiFetch } from '../../api';
import { pluralize } from '../../utils/courtFormat';
import { formatDate } from './formatDate';
import './Profile.css';

const STATUS_LABELS = { pending: 'Pending review', approved: 'Approved', rejected: 'Not approved' };

export default function MySuggestions() {
  const [suggestions, setSuggestions] = useState([]);
  const [status, setStatus] = useState('loading');

  const load = useCallback(async (signal) => {
    setStatus('loading');
    try {
      const data = await apiFetch('/courts/suggestions/my', { signal });
      setSuggestions(data?.suggestions || []);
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

  return (
    <div>
      <div className="pf-section-head">
        <h2 className="pf-section-title">My suggestions</h2>
      </div>

      {status === 'loading' && <StateBlock variant="loading" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          title="Couldn't load your suggestions"
          message="Check your connection and try again."
          action={<button type="button" className="ryc-btn ryc-btn--primary" onClick={() => load()}>Retry</button>}
        />
      )}
      {status === 'ready' && suggestions.length === 0 && (
        <StateBlock
          title="No suggestions yet"
          message="Know a court that's missing? Suggest it from the home page and follow its review here."
          action={<Link className="ryc-btn ryc-btn--primary" to="/">Go to home page</Link>}
        />
      )}

      {status === 'ready' && suggestions.length > 0 && (
        <>
          <ul className="pf-list">
            {suggestions.map((s) => (
              <li key={s.id} className="ryc-card pf-item">
                <div className="pf-item__head">
                  <div>
                    <h3 className="pf-item__title">{s.name}</h3>
                    <p className="pf-item__meta">{s.address}</p>
                  </div>
                  <span className={`ryc-chip pf-status--${STATUS_LABELS[s.status] ? s.status : 'pending'}`}>
                    {STATUS_LABELS[s.status] || s.status}
                  </span>
                </div>
                <div className="pf-item__chips">
                  {s.sport_type && <span className="ryc-chip">{s.sport_type}</span>}
                </div>
                <p className="pf-item__meta">
                  Suggested {formatDate(s.created_at)}
                  {s.reviewed_at && ` · Reviewed ${formatDate(s.reviewed_at)}`}
                </p>
                {s.admin_notes && (
                  <p className="pf-note"><strong>Moderator note:</strong> {s.admin_notes}</p>
                )}
              </li>
            ))}
          </ul>
          <p className="pf-count">{pluralize(suggestions.length, 'suggestion')}</p>
        </>
      )}
    </div>
  );
}
