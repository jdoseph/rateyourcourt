import React, { useEffect, useState } from 'react';
import './PWA.css';

// Debounced so a brief drop during navigation does not flash the banner.
const OFFLINE_DELAY_MS = 2000;

export default function OfflineIndicator() {
  const [offline, setOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    let timer;
    const handleOnline = () => {
      clearTimeout(timer);
      setOffline(false);
    };
    const handleOffline = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setOffline(!navigator.onLine), OFFLINE_DELAY_MS);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <div className={`ryc-offline${offline ? ' is-visible' : ''}`} role="status" aria-live="polite">
      {offline && (
        <>
          <i className="bi bi-wifi-off" aria-hidden="true" /> You're offline. Some content may be out of date.
        </>
      )}
    </div>
  );
}
