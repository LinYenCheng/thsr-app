const CACHE_NAME = 'thsr-app-v2';
const BASE_PATH = new URL(self.registration.scope).pathname.replace(/\/$/, '');
const APP_SHELL = [`${BASE_PATH}/`, `${BASE_PATH}/index.html`, `${BASE_PATH}/manifest.json`, `${BASE_PATH}/offline.html`];
const OFFLINE_URL = `${BASE_PATH}/offline.html`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith('thsr-app-') && key !== CACHE_NAME).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(`${BASE_PATH}/index.html`, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(`${BASE_PATH}/index.html`)) || caches.match(OFFLINE_URL)),
    );
    return;
  }

  // Vite emits fingerprinted assets, so cached bundles remain valid until the
  // next deployment and can boot the app without a network connection.
  if (url.pathname.startsWith(`${BASE_PATH}/assets/`)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
  }
});
