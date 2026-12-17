import React, { useEffect, useState } from 'react';
import { isAutomated, isStandalone, pwaInstallManager } from '../../utils/pwa';
import './PWA.css';

const DISMISS_KEY = 'pwa-banner-dismissed';
const DISMISS_DAYS = 7;

function dismissedRecently() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function rememberDismiss() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // storage blocked: the bar may show again next visit
  }
}

// Shown only after the browser fired a real beforeinstallprompt (captured in utils/pwa.js).
export default function PWAInstallBanner() {
  const [installable, setInstallable] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isAutomated() || isStandalone() || dismissedRecently()) return undefined;
    setInstallable(pwaInstallManager.getInstallable());
    return pwaInstallManager.subscribe((event) => setInstallable(event === 'installable'));
  }, []);

  if (!installable) return null;

  const handleDismiss = () => {
    setInstallable(false);
    rememberDismiss();
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const { outcome } = await pwaInstallManager.showInstallPrompt();
      if (outcome !== 'accepted') rememberDismiss();
      setInstallable(false);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="ryc-pwa-banner" role="region" aria-label="Install app">
      <button type="button" className="ryc-pwa-banner__btn" onClick={handleInstall} disabled={installing}>
        {installing ? 'Installing…' : 'Install app'}
      </button>
      <button type="button" className="ryc-pwa-banner__btn ryc-pwa-banner__btn--quiet" onClick={handleDismiss}>
        Not now
      </button>
    </div>
  );
}
