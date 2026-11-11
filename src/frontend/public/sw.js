// SignCoach MR — Service Worker (offline-first)
// Bump CACHE_NAME on every deploy to invalidate stale assets.
const CACHE_NAME = 'signcoach-v3.4.1';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/data/signs_catalog.json',
  '/models/canonical_hands.json',
  '/models/alphabet_weights.json',
  '/models/sequence_model_weights.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // IMPORTANT : Ne jamais intercepter les vidéos ni les requêtes Range (HTTP 206)
  // qui bloquent la lecture vidéo sous Safari/iOS et provoquent des erreurs de cache sous Chrome
  const url = event.request.url;
  const isMedia = event.request.destination === 'video' ||
                  event.request.destination === 'audio' ||
                  url.endsWith('.mp4') ||
                  url.endsWith('.webm') ||
                  event.request.headers.get('range');

  if (isMedia) {
    return; // Laisser le navigateur gérer directement le streaming vidéo
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        return response;
      });
    })
  );
});
