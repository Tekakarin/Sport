var CACHE_VERSION = 'v1';
var SHELL_CACHE = 'minuteur-combat-shell-' + CACHE_VERSION;
var MEDIA_CACHE = 'minuteur-combat-media-' + CACHE_VERSION;

var SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return cache.addAll(SHELL_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  var keep = [SHELL_CACHE, MEDIA_CACHE];
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (keep.indexOf(key) === -1) {
            return caches.delete(key);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Cache-first pour les GIFs / images externes (cdn.jsdelivr.net)
  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (response) {
            if (response && (response.ok || response.type === 'opaque')) {
              cache.put(req, response.clone());
            }
            return response;
          }).catch(function () {
            return cached || Response.error();
          });
        });
      })
    );
    return;
  }

  // Network-first pour index.html / navigation (mise à jour dès qu'il y a du réseau)
  var isNavigation = req.mode === 'navigate';
  var isIndexHtml = url.origin === self.location.origin &&
    (url.pathname.endsWith('/index.html') || url.pathname.endsWith('/'));

  if (isNavigation || isIndexHtml) {
    event.respondWith(
      fetch(req).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(SHELL_CACHE).then(function (cache) {
            cache.put('./index.html', copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match('./index.html') || caches.match('./');
        });
      })
    );
    return;
  }

  // Autres ressources locales (manifest, icônes) : Cache-first avec repli réseau
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(SHELL_CACHE).then(function (cache) {
              cache.put(req, copy);
            });
          }
          return response;
        });
      })
    );
  }
});
