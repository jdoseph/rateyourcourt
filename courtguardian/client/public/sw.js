// Rate Your Court service worker.
// shortcut: VERSION is bumped by hand when caching rules change; hashed /static/ files make per-build bumps unnecessary. Move to Workbox InjectManifest if per-build precache is needed.
const VERSION = 'v2';
const CACHE_NAME = `ryc-${VERSION}`;

const PRECACHE = ['/', '/manifest.json', '/favicon.svg', '/icon-192.png', '/icon-logo.svg', '/single-line-logo.svg'];

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
  // Also cache the build's entry bundles so the first offline launch works. Best effort.
  try {
    const res = await fetch('/asset-manifest.json', { cache: 'reload' });
    if (!res.ok) return;
    const { entrypoints = [] } = await res.json();
    await cache.addAll(entrypoints.map((path) => `/${path}`));
  } catch {
    // No manifest (dev) or a bundle failed: runtime caching fills it in.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(async () => {
    // The v1 worker served a stale cache-first shell and old pages cannot send SKIP_WAITING, so replace it at once.
    if (await caches.has('courtguardian-v1')) await self.skipWaiting();
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// The page posts this when the user accepts the "new version" prompt.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    const type = response.headers.get('content-type') || '';
    // Every route serves the same SPA shell, so keep the newest copy under '/'.
    if (response.ok && type.includes('text/html')) cache.put('/', response.clone());
    return response;
  } catch {
    return (await cache.match('/')) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFallingBackToCache(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match(request)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Cross-origin (Google sign-in, fonts, icons) and the API are never cached: API responses can be per-user.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
  } else if (url.pathname.startsWith('/static/')) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFallingBackToCache(request));
  }
});
