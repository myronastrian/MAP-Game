// Offline cache for Pollack’s Treasure Hunt. Bump CACHE with each build.
const CACHE = 'treasure-hunt-__BUILD_ID__';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png', /*ASSETS*/];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  // network first so a new build shows up when online; cached copy when offline
  // the page itself always asks GitHub for the newest copy, skipping the phone's web cache
  const page = e.request.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(e.request.url).pathname);
  e.respondWith(fetch(page ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
