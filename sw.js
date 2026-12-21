/* Offline cache for Practice Room. Bump CACHE with every release. */
const CACHE = 'practice-room-v33';
const FILES = ['./', 'index.html', 'app.js', 'audio.js', 'scales.js', 'sight.js', 'fingers.js', 'routines.js', 'abcjs-basic-min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'samples/cello-53.mp3', 'samples/cello-57.mp3', 'samples/cello-60.mp3', 'samples/cello-64.mp3', 'samples/cello-67.mp3', 'samples/cello-71.mp3', 'samples/cello-74.mp3', 'samples/cello-77.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('practice-room-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Network first, so updates arrive when online, and the cache when offline. 'no-cache' asks the server whether each
  // file has changed, so an update never arrives as a mix of old and new files. Only good answers are kept.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok && r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
