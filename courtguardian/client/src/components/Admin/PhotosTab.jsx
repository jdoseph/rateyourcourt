import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, resolveMediaUrl } from '../../api';
import { useToast } from '../../context/ToastContext';
import { REPORT_REASONS } from '../Photos/ReportPhotoDialog';
import { StateBlock } from '../ui';
import ConfirmDialog from './ConfirmDialog';
import useProcessing from './useProcessing';

const reasonLabel = (value) => REPORT_REASONS.find((r) => r.value === value)?.label || value;
const keyOf = (p) => `${p.photo_type}:${p.id}`;

/** Reported or auto-hidden photos (moderators and admins). */
export default function PhotosTab() {
  const { showSuccess, showError } = useToast();
  const { isProcessing, run } = useProcessing();
  const [photos, setPhotos] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [removing, setRemoving] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    apiFetch('/moderation/photos?limit=100', { signal: controller.signal })
      .then((data) => {
        setPhotos(data?.photos || []);
        setStatus('ready');
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [reloadKey]);

  const act = (photo, method, path, message) => run(keyOf(photo), async () => {
    try {
      await apiFetch(`/moderation/photos/${photo.photo_type}/${photo.id}${path}`, { method });
      setPhotos((list) => list.filter((p) => keyOf(p) !== keyOf(photo)));
      showSuccess(message);
    } catch (err) {
      showError(err.message || 'Action failed');
    }
  });

  const confirmRemove = async () => {
    await act(removing, 'DELETE', '', 'Photo removed.');
    setRemoving(null);
  };

  return (
    <div className="admin-tab">
      <div className="admin-tab__head">
        <h3>Photos <span className="ryc-num admin-count">{photos.length}</span></h3>
        <p className="ryc-meta">Reported and hidden photos. Three reports hide a photo until it is approved.</p>
      </div>

      {status === 'loading' && <StateBlock variant="loading" message="Loading photos…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          headingLevel={4}
          title="Could not load photos"
          action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {status === 'ready' && photos.length === 0 && (
        <StateBlock headingLevel={4} title="All caught up" message="No reported or hidden photos." />
      )}

      {status === 'ready' && photos.length > 0 && (
        <ul className="ryc-list">
          {photos.map((p) => {
            const busy = isProcessing(keyOf(p));
            return (
              <li key={keyOf(p)} className="ryc-row admin-item admin-photo" aria-busy={busy}>
                <a className="admin-photo__thumb" href={resolveMediaUrl(p.photo_url)} target="_blank" rel="noreferrer">
                  <img src={resolveMediaUrl(p.thumbnail_url)} alt={`Open full size, uploaded by ${p.username || 'unknown'}`} loading="lazy" />
                </a>
                <div className="admin-item__body">
                  <h4 className="admin-item__title">
                    {p.court_id ? <Link to={`/courts/${p.court_id}`}>{p.court_name}</Link> : 'Unknown court'}
                  </h4>
                  <p className="ryc-meta">
                    {p.photo_type === 'review' ? 'Review photo' : 'Court photo'} · by {p.username || 'unknown'} · <span className="ryc-num">{new Date(p.created_at).toLocaleDateString()}</span>
                  </p>
                  <p className="ryc-meta">
                    {!p.is_approved && <><span className="ryc-dot admin-photo__hidden">Hidden</span>{' · '}</>}
                    <span className="ryc-num">{p.report_count}</span> {p.report_count === 1 ? 'report' : 'reports'}
                    {p.reasons.length > 0 && ` · ${p.reasons.map(reasonLabel).join(', ')}`}
                  </p>
                  {p.notes.map((n, i) => <p key={i} className="admin-item__text">"{n}"</p>)}
                </div>
                <div className="admin-actions">
                  <button type="button" className="ryc-btn ryc-btn--danger" disabled={busy} onClick={() => setRemoving(p)}>Remove</button>
                  <button type="button" className="ryc-btn" disabled={busy} onClick={() => act(p, 'PATCH', '/approve', 'Photo approved.')}>
                    {busy ? 'Working…' : 'Approve'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        show={Boolean(removing)}
        title="Remove photo?"
        confirmLabel="Remove"
        danger
        busy={removing ? isProcessing(keyOf(removing)) : false}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      >
        <p className="mb-0">The photo and its files are deleted. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
