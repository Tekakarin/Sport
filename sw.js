var CACHE_VERSION = 'v4';
var SHELL_CACHE = 'minuteur-combat-shell-' + CACHE_VERSION;
var MEDIA_CACHE = 'minuteur-combat-media-' + CACHE_VERSION;

var SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './ppl/workoutData.js',
  './ppl/progressionEngine.js',
  './ppl/ppl.css',
  './ppl/pplApp.js'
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

  // Cache-first pour les vidéos PPL locales (support Range hors-ligne sécurisé : on ne met en cache que les réponses 200 complètes)
  if (url.origin === self.location.origin && url.pathname.indexOf('/videos/ppl/') !== -1) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(function (cache) {
        return cache.match(req.url).then(function (cached) {
          if (cached) {
            var rangeHeader = req.headers.get('range');
            if (!rangeHeader) return cached;
            return cached.arrayBuffer().then(function (buf) {
              var match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
              if (!match) return cached;
              var start = parseInt(match[1], 10);
              var end = match[2] ? Math.min(buf.byteLength - 1, parseInt(match[2], 10)) : (buf.byteLength - 1);
              if (start >= buf.byteLength || start > end) {
                return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
              }
              return new Response(buf.slice(start, end + 1), {
                status: 206,
                statusText: 'Partial Content',
                headers: {
                  'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
                  'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
                  'Content-Length': String(end - start + 1),
                  'Accept-Ranges': 'bytes'
                }
              });
            });
          }
          return fetch(req).then(function (response) {
            if (response && response.status === 200) {
              cache.put(req.url, response.clone());
            } else if (response && response.status === 206) {
              fetch(req.url).then(function (fullResp) {
                if (fullResp && fullResp.status === 200) {
                  cache.put(req.url, fullResp);
                }
              }).catch(function () {});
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

  // Autres ressources locales (manifest, icônes, ppl/*) : Cache-first avec repli réseau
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
