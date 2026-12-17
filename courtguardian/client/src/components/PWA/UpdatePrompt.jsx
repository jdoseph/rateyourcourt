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
      <p className="ryc-pwa-banner__text">New version available.</p>
      <button type="button" className="ryc-pwa-banner__btn" onClick={handleReload} disabled={reloading}>
        {reloading ? 'Reloading…' : 'Reload'}
      </button>
      <button type="button" className="ryc-pwa-banner__btn ryc-pwa-banner__btn--quiet" onClick={() => setWorker(null)}>
        Later
      </button>
    </div>
  );
}
