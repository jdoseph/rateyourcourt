// PWA helpers. The service worker itself is registered once, in index.js.

export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  window.navigator.standalone === true ||
  document.referrer.startsWith('android-app://');

export const isAutomated = () => navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent);

// beforeinstallprompt can fire before React mounts, so it is captured at module load.
class PWAInstallManager {
  constructor() {
    this.deferredPrompt = null;
    this.listeners = new Set();
    window.addEventListener('beforeinstallprompt', (e) => {
      if (isAutomated()) return; // automated/headless browsers never get the install bar
      e.preventDefault();
      this.deferredPrompt = e;
      this.notify('installable');
    });
    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.notify('installed');
    });
  }

  getInstallable() {
    return Boolean(this.deferredPrompt);
  }

  async showInstallPrompt() {
    const prompt = this.deferredPrompt;
    if (!prompt) return { outcome: 'dismissed' };
    this.deferredPrompt = null;
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    return { outcome };
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify(event) {
    this.listeners.forEach((callback) => callback(event));
  }
}

export const pwaInstallManager = new PWAInstallManager();

// Calls onUpdate(worker) when a new service worker is installed and waiting behind the current one.
export function watchForServiceWorkerUpdate(onUpdate) {
  if (!('serviceWorker' in navigator)) return () => {};
  let cancelled = false;
  const report = (worker) => {
    if (!cancelled && worker && navigator.serviceWorker.controller) onUpdate(worker);
  };
  navigator.serviceWorker.ready.then((registration) => {
    report(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed') report(worker);
      });
    });
  }).catch(() => {});
  return () => { cancelled = true; };
}

export function applyServiceWorkerUpdate(worker) {
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  worker.postMessage({ type: 'SKIP_WAITING' });
}
