/* KMB Timetable Viewer — app shell cache only (never caches Apps Script data) */
const C = 'kmbv-v11';
const SHELL = ['./', 'index.html', 'kmb.css?v=11', 'view.js?v=1', 'rot.js?v=1', 'config.js?v=2', 'logo.webp', 'icon-192.png?v=1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Apps Script, fonts, CDN: straight to network
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
