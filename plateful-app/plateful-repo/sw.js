// SimpleMeal service worker. A new VERSION is stamped on every deploy.
const VERSION = '__APP_VERSION__';
const CACHE = 'simplemeal-' + VERSION;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './config.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/badge-96.png', './icons/apple-touch-icon.png', './icons/maskable-512.png'];
const NOTIF = { icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', vibrate: [60, 40, 60], renotify: true };

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^(simplemeal|nouri|plateful)-/.test(k) && k !== CACHE && k !== 'simplemeal-models').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.endsWith('version.json')) return;
  if (url.pathname.includes('/models/')) {
    e.respondWith(caches.open('simplemeal-models').then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return res; }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; })));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  const actions = d.tag === 'update' ? [{ action: 'open', title: 'Open SimpleMeal' }] : (d.url || '').includes('meals') ? [{ action: 'log', title: 'Log it' }, { action: 'open', title: 'See meal' }] : [];
  e.waitUntil(self.registration.showNotification(d.title || 'SimpleMeal', Object.assign({}, NOTIF, { body: d.body || '', tag: d.tag || 'simplemeal', data: { url: d.url || './' }, actions })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let url = (e.notification.data && e.notification.data.url) || './';
  if (e.action === 'log') url = './#log';
  const target = new URL(url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(target).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});
