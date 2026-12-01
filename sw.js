// Guarda la app para que abra rápido y sin conexión; los datos siempre se piden nuevos primero.
var V = 'radar-valor-v1';
var BASE = ['./', 'index.html', 'app.css', 'estilo.css', 'motor.js', 'panel.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/apple-touch-icon.png', 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(BASE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.hostname === 'api.github.com') return;
  if (url.pathname.indexOf('/data/') !== -1) {
    e.respondWith(fetch(req).then(function (res) {
      var copia = res.clone();
      caches.open(V).then(function (c) { c.put(url.origin + url.pathname, copia); });
      return res;
    }).catch(function () { return caches.match(url.origin + url.pathname); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (cached) {
    var red = fetch(req).then(function (res) {
      if (res.ok) { var copia = res.clone(); caches.open(V).then(function (c) { c.put(req, copia); }); }
      return res;
    }).catch(function () { return cached; });
    return cached || red;
  }));
});
