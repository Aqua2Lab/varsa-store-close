/* App shell cache. AUDIT_CACHE, AUDIT_CACHE_PREFIX, and AUDIT_ASSETS are set by the env sw.js. */
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(AUDIT_CACHE).then(function (cache) {
    return cache.addAll(AUDIT_ASSETS.map(function (path) {
      return new URL(path, self.location).toString();
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.indexOf(AUDIT_CACHE_PREFIX) === 0 && key !== AUDIT_CACHE;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/exec') !== -1) return;
  event.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(AUDIT_CACHE).then(function (cache) { cache.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match(new URL('index.html', self.registration.scope));
      return new Response('', { status: 504, statusText: 'offline' });
    });
  }));
});
