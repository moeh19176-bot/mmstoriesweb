/* MM Stories service worker — app shell cache for PWA install + offline open.
   Downloaded books and Gallery images live in localStorage (in-app only);
   this worker never writes anything to the device File Manager.
   Navigations are network-first so readers always get the freshest page
   when online; the cached shell is only an offline fallback. */
var CACHE_NAME = 'mmstories-shell-v1';
var SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (c) {
      return c.addAll(SHELL).catch(function () { /* shell optional */ });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE_NAME;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }

  /* Cross-origin (story feed API, Drive covers, fonts): leave to the
     network untouched so nothing is ever served stale. */
  if (url.origin !== self.location.origin) return;

  /* Page navigations: network-first, cached shell when offline. */
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (c) { c.put('index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('index.html');
      })
    );
    return;
  }

  /* Same-origin static assets (icons, manifest): cache-first. */
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request);
    })
  );
});
