/* Offline cache for Practice Room */
const CACHE = 'practice-room-v32';
const FILES = ['./', 'index.html', 'app.js', 'audio.js', 'scales.js', 'sight.js', 'fingers.js', 'abcjs-basic-min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'samples/cello-53.mp3', 'samples/cello-57.mp3', 'samples/cello-60.mp3', 'samples/cello-64.mp3', 'samples/cello-67.mp3', 'samples/cello-71.mp3', 'samples/cello-74.mp3', 'samples/cello-77.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // network first so updates arrive when online, cache when offline
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
