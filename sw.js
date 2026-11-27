// Offline support: cache the app shell, serve cache-first, update in the background.
const VERSION = 'lw-v1.0.0';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'js/core/util.js', 'js/core/timer.js', 'js/core/shells.js', 'js/core/growth.js', 'js/core/recurrence.js', 'js/core/stats.js', 'js/core/backup.js',
  'js/data/db.js', 'js/data/store.js',
  'js/island/catalog.js', 'js/island/art.js', 'js/island/render.js',
  'js/ui/app.js', 'js/ui/dom.js', 'js/ui/shared.js', 'js/ui/today.js', 'js/ui/tasks.js', 'js/ui/island.js', 'js/ui/records.js', 'js/ui/settings.js', 'js/ui/charts.js', 'js/ui/sound.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
