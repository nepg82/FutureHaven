const CACHE_NAME = 'futurehaven-v1.0.0';
const ASSETS = [
  './',
  './index.html',
  './admin.html',
  './manifest.json',
  './styles.css',
  './app.js',
  './app-icons/app-icon-192.png',
  './app-icons/app-icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  // Never cache GitHub API calls — always hit the network so backups/pulls are live.
  if (event.request.url.includes('api.github.com')) {
    event.respondWith(fetch(event.request));
    return;
  }
  // Network-first for navigation, cache-first for everything else — keeps
  // the app usable offline while still picking up updates when online.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request.url.includes('admin') ? './admin.html' : './index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});
