import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { useToast } from '../../context/ToastContext';
import { StateBlock } from '../ui';
import './CourtConditions.css';

export const CONDITION_LABELS = {
  busy: 'Busy', quiet: 'Quiet', nets_down: 'Nets down', wet: 'Wet', lights_on: 'Lights on', lights_out: 'Lights out', closed: 'Closed',
};
// Pairs that cannot both be true; picking one clears the other (the server rejects both).
const OPPOSITE = { busy: 'quiet', quiet: 'busy', lights_on: 'lights_out', lights_out: 'lights_on' };
const MAX_NOTE = 140;

// "Busy · nets down"
export function formatConditions(list) {
  const text = list.map((c) => CONDITION_LABELS[c] || c).join(' · ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function CourtConditions({ courtId, loggedIn }) {
  const { showSuccess, showError } = useToast();
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('loading');
  const [picked, setPicked] = useState([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      setReports(await apiFetch(`/courts/${courtId}/conditions`, { auth: false }));
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [courtId]);

  useEffect(() => { load(); }, [load]);

  const toggle = (key) => setPicked((p) => (
    p.includes(key) ? p.filter((k) => k !== key) : [...p.filter((k) => k !== OPPOSITE[key]), key]
  ));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await apiFetch(`/courts/${courtId}/conditions`, { method: 'POST', body: { conditions: picked, note } });
      setPicked([]);
      setNote('');
      showSuccess('Thanks. Your report is up for 6 hours.');
      load();
    } catch (err) {
      showError(err.message || 'Could not send your report.');
    } finally {
      setSending(false);
    }
  };

  let body;
  if (status === 'loading') body = <StateBlock variant="loading" message="Loading conditions…" />;
  else if (status === 'error') {
    body = <StateBlock variant="error" message="Conditions could not load." action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={load}>Try again</button>} />;
  } else if (!reports.length) body = <p className="ryc-meta conditions__empty">No reports in the last 6 hours.</p>;
  else {
    body = (
      <ul className="conditions__list">
        {reports.map((r) => (
          <li key={r.id} className="conditions__row">
            <span>{formatConditions(r.conditions)}</span>
            <span className="ryc-meta"> — <span className="ryc-num">{r.relative_time}</span> · {r.username || 'a player'}</span>
            {r.note && <p className="conditions__note">{r.note}</p>}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="court-section" aria-labelledby="conditions-title">
      <div className="court-section__head">
        <h2 id="conditions-title">Conditions</h2>
      </div>
      <div className="ryc-card conditions__card">
      {body}
      {loggedIn ? (
        <form className="conditions__form" onSubmit={submit} aria-label="Report conditions">
          <div className="conditions__toggles" role="group" aria-label="What is it like now?">
            {Object.entries(CONDITION_LABELS).map(([key, label]) => (
              <button key={key} type="button" className="ryc-chip" aria-pressed={picked.includes(key)} onClick={() => toggle(key)}>{label}</button>
            ))}
          </div>
          <div className="conditions__send">
            <input
              className="ryc-input"
              aria-label="Note (optional)"
              placeholder="Note (optional)"
              maxLength={MAX_NOTE}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button type="submit" className="ryc-btn" disabled={!picked.length || sending}>{sending ? 'Sending…' : 'Report'}</button>
          </div>
        </form>
      ) : (
        <p className="ryc-meta conditions__prompt">
          <button type="button" className="ryc-btn ryc-btn--text conditions__login" onClick={() => window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }))}>Log in</button> to report conditions.
        </p>
      )}
      </div>
    </section>
  );
}
