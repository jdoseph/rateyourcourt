import React, { useEffect, useState } from 'react';
import { isIOS, isStandalone, pwaInstallManager } from '../../utils/pwa';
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
    // storage blocked: the banner may show again next visit
  }
}

export default function PWAInstallBanner() {
  // 'prompt' = browser install prompt available; 'ios' = show Add to Home Screen hint.
  const [mode, setMode] = useState(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isStandalone() || dismissedRecently()) return undefined;
    // iOS Safari never fires beforeinstallprompt.
    if (isIOS()) {
      setMode('ios');
      return undefined;
    }
    if (pwaInstallManager.getInstallable()) setMode('prompt');
    return pwaInstallManager.subscribe((event) => {
      setMode(event === 'installable' ? 'prompt' : null);
    });
  }, []);

  if (!mode) return null;

  const handleDismiss = () => {
    setMode(null);
    rememberDismiss();
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const { outcome } = await pwaInstallManager.showInstallPrompt();
      if (outcome !== 'accepted') rememberDismiss();
      setMode(null);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="ryc-pwa-banner" role="region" aria-label="Install app">
      <p className="ryc-pwa-banner__text">
        <strong>Install Rate Your Court</strong>
        <br />
        {mode === 'ios'
          ? <>Tap Share <i className="bi bi-box-arrow-up" aria-hidden="true" />, then Add to Home Screen.</>
          : 'Get quick access from your home screen.'}
      </p>
      <div className="ryc-pwa-banner__actions">
        <button type="button" className="ryc-btn ryc-btn--ghost" onClick={handleDismiss}>
          {mode === 'ios' ? 'Got it' : 'Maybe later'}
        </button>
        {mode === 'prompt' && (
          <button type="button" className="ryc-btn ryc-btn--primary" onClick={handleInstall} disabled={installing}>
            {installing ? 'Installing…' : 'Install'}
          </button>
        )}
      </div>
    </div>
  );
}
