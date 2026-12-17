import React, { useEffect, useState } from 'react';
import { applyServiceWorkerUpdate, watchForServiceWorkerUpdate } from '../../utils/pwa';
import './PWA.css';

export default function UpdatePrompt() {
  const [worker, setWorker] = useState(null);
  const [reloading, setReloading] = useState(false);

  useEffect(() => watchForServiceWorkerUpdate(setWorker), []);

  if (!worker) return null;

  const handleReload = () => {
    setReloading(true);
    applyServiceWorkerUpdate(worker);
  };

  return (
    <div className="ryc-pwa-banner" role="status" aria-live="polite">
      <p className="ryc-pwa-banner__text">
        <strong>A new version is available.</strong> Reload to update.
      </p>
      <div className="ryc-pwa-banner__actions">
        <button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setWorker(null)}>
          Later
        </button>
        <button type="button" className="ryc-btn ryc-btn--primary" onClick={handleReload} disabled={reloading}>
          {reloading ? 'Reloading…' : 'Reload'}
        </button>
      </div>
    </div>
  );
}
