// Service Worker for 衛生福利部彰化醫院 - 院內分機 & NP職務分配表及簡碼
// Version: v1

const CACHE_NAME = 'internal-ext-pwa-v1';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.webmanifest?v=1',
  './icons/favicon-32.png?v=1',
  './icons/icon-180.png?v=1',
  './icons/icon-192.png?v=1',
  './icons/icon-512.png?v=1'
];

// Install: Precache core assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

// Activate: Remove old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve()))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch: Network-first for HTML, Cache-first for static icons/manifest
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Only handle GET requests from the same origin
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Bypass cache for explicit Pull-to-Refresh connectivity checks (no-store)
  if (request.cache === 'no-store' && request.mode !== 'navigate') {
    return;
  }

  // HTML page: Network-first with no-cache so GitHub Pages updates arrive immediately
  if (
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html')
  ) {
    event.respondWith(
      fetch(request.url, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
              if (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
                cache.put('./index.html', responseClone.clone());
              }
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match(request)
          .then((cached) => cached || caches.match('./index.html'))
          .then((cached) => cached || caches.match('./'))
        )
    );
    return;
  }

  // Static assets (icons, manifest): Cache-first with network fallback
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      });
    })
  );
});
