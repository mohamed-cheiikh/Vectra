// Vectra — Service Worker (production uniquement, enregistré par src/main.jsx)
// Changer CACHE_NAME à chaque version (aligné sur package.json) pour invalider l'ancien cache.
const CACHE_NAME = 'signcoach-v3.6.0';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/brand/vectra-logo.svg',
  '/data/signs_catalog.json',
  '/models/canonical_hands.json',
  '/models/alphabet_weights.json',
  '/models/sequence_model_weights.json',
];

// Jamais mis en cache : API du tuteur (état en direct), sources Vite de développement.
const NEVER_CACHE_PREFIXES = ['/api/', '/src/', '/@vite', '/@fs/', '/@react-refresh', '/node_modules/'];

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

function putInCache(request, response) {
  if (!response || response.status !== 200 || response.type === 'opaque') return response;
  const clone = response.clone();
  caches.open(CACHE_NAME).then(cache => cache.put(request, clone)).catch(() => {});
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // CDN / Google : le navigateur gère
  if (NEVER_CACHE_PREFIXES.some(p => url.pathname.startsWith(p))) return;

  // Vidéos et requêtes Range (HTTP 206) : jamais interceptées (blocages Safari/iOS).
  const isMedia = request.destination === 'video' ||
                  request.destination === 'audio' ||
                  url.pathname.endsWith('.mp4') ||
                  url.pathname.endsWith('.webm') ||
                  request.headers.get('range');
  if (isMedia) return;

  // Pages HTML : réseau d'abord (toujours la dernière version), cache seulement hors ligne.
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then(response => putInCache(request, response))
        .catch(() => caches.match(request).then(c => c || caches.match('/index.html')))
    );
    return;
  }

  // Ressources statiques (JS/CSS hachés, modèles, textures) : cache d'abord.
  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => putInCache(request, response)))
  );
});
