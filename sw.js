// Offline-Cache: App läuft auch ohne Netz. Bei Änderungen VERSION erhöhen.
const VERSION = 'v8';
const FILES = ['./', 'index.html', 'styles.css?v=6', 'app.js?v=6', 'timer.js?v=6', 'habits.js?v=6', 'manifest.webmanifest', 'icons/icon-full-180.png', 'icons/icon-full-192.png', 'icons/icon-full-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Netz zuerst, damit Updates sofort ankommen; offline aus dem Cache.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
