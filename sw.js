var CACHE_NAME = 'openstudy-static-v4';
var ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/tokens.css',
  './styles/shell.css',
  './styles/views.css',
  './styles/study.css',
  './js/storage.js',
  './js/i18n.js',
  './js/ingest.js',
  './js/prompts.js',
  './js/ai-client.js',
  './js/grader.js',
  './js/motion.js',
  './js/ui.js',
  './js/app.js'
];

function isAIRequestPath(pathname) {
  var p = String(pathname || '').toLowerCase();
  return p.indexOf('/v1/') !== -1 ||
    p.indexOf('/api/') !== -1 ||
    p.indexOf('chat/completions') !== -1 ||
    p.indexOf('/messages') !== -1 ||
    p.indexOf('generatecontent') !== -1;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(ASSETS);
    }).catch(function () { return undefined; })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) {
          return caches.delete(k);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (_err) {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (isAIRequestPath(url.pathname)) return;

  // Cache-first for core static assets on offline school Chromebooks
  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (networkRes) {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          var copy = networkRes.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return networkRes;
      }).catch(function () {
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return new Response('', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
