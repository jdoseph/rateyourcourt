import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import './HelpfulButton.css';

// "Helpful · 3" toggle on a review. Authors see the count only; logged-out clicks open the login modal.
export default function HelpfulButton({ courtId, review }) {
  const { user } = useAuth();
  const { showError } = useToast();
  const [state, setState] = useState({ count: review.helpful_count || 0, voted: Boolean(review.voted_by_me) });
  const [busy, setBusy] = useState(false);

  // A refetched list (sort change, login) carries fresh values.
  useEffect(() => {
    setState({ count: review.helpful_count || 0, voted: Boolean(review.voted_by_me) });
  }, [review.helpful_count, review.voted_by_me]);

  const label = <>Helpful{state.count > 0 && <> · <span className="ryc-num">{state.count}</span></>}</>;

  if (review.is_own_review) return state.count > 0 ? <span className="ryc-meta">{label}</span> : null;

  const toggle = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent('auth:open', { detail: 'login' }));
      return;
    }
    setBusy(true);
    try {
      const data = await apiFetch(`/courts/${courtId}/reviews/${review.id}/helpful`, { method: state.voted ? 'DELETE' : 'POST' });
      setState({ count: data.helpful_count, voted: data.voted_by_me });
    } catch (err) {
      showError(err.message || 'Could not save your vote');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className="ryc-btn ryc-btn--text review__helpful" aria-pressed={state.voted} disabled={busy} onClick={toggle}>
      {label}
    </button>
  );
}
