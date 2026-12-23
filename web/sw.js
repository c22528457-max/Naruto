/* 忍界生存战 v3.7 PWA Service Worker：导航网络优先、资源缓存优先、离线可玩 */
const VERSION = 'naruto-web-v3.7.3-1';
const PRECACHE = [
  './',
  './assets/leaf_map.png',
  './assets/fx/qilin_head.png',
  './assets/map_chunks/chunk_0.png',
  './assets/map_chunks/chunk_1.png',
  './assets/map_chunks/chunk_2.png',
  './assets/map_chunks/chunk_3.png',
  './assets/map_chunks/chunk_4.png',
  './assets/map_chunks/chunk_5.png',
  './assets/map_chunks/chunk_6.png',
  './assets/map_chunks/chunk_7.png',
  './assets/portraits/hashirama.png',
  './assets/portraits/madara.png',
  './assets/portraits/naruto.png',
  './assets/portraits/sakura.png',
  './assets/portraits/sasuke.png',
  './assets/sprites/centipede_0.png',
  './assets/sprites/centipede_1.png',
  './assets/sprites/chameleon_0.png',
  './assets/sprites/chameleon_1.png',
  './assets/sprites/crab_0.png',
  './assets/sprites/crab_1.png',
  './assets/sprites/hashirama_idle.png',
  './assets/sprites/hashirama_run1.png',
  './assets/sprites/hashirama_run2.png',
  './assets/sprites/hashirama_run3.png',
  './assets/sprites/hashirama_run4.png',
  './assets/sprites/hellhound_0.png',
  './assets/sprites/hellhound_1.png',
  './assets/sprites/lobster_0.png',
  './assets/sprites/lobster_1.png',
  './assets/sprites/madara_idle.png',
  './assets/sprites/madara_run1.png',
  './assets/sprites/madara_run2.png',
  './assets/sprites/madara_run3.png',
  './assets/sprites/madara_run4.png',
  './assets/sprites/naruto_idle.png',
  './assets/sprites/naruto_run1.png',
  './assets/sprites/naruto_run2.png',
  './assets/sprites/naruto_run3.png',
  './assets/sprites/naruto_run4.png',
  './assets/sprites/panda_0.png',
  './assets/sprites/panda_1.png',
  './assets/sprites/rhino_0.png',
  './assets/sprites/rhino_1.png',
  './assets/sprites/sakura_idle.png',
  './assets/sprites/sakura_run1.png',
  './assets/sprites/sakura_run2.png',
  './assets/sprites/sakura_run3.png',
  './assets/sprites/sakura_run4.png',
  './assets/sprites/sasuke_idle.png',
  './assets/sprites/sasuke_run1.png',
  './assets/sprites/sasuke_run2.png',
  './assets/sprites/sasuke_run3.png',
  './assets/sprites/sasuke_run4.png',
  './assets/sprites/salamander_0.png',
  './assets/sprites/salamander_1.png',
  './assets/sprites/yatagarasu_0.png',
  './assets/sprites/yatagarasu_1.png',
  './core.js',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './index.html',
  './main.js',
  './manifest.webmanifest',
  './render.js',
];
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) { return cache.addAll(PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('naruto-web-') === 0 && k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    // Always try the newest page; if offline, use the precached app shell.
    event.respondWith(
      fetch(event.request).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          event.waitUntil(caches.open(VERSION).then(function (cache) { return cache.put(event.request, copy); }));
        }
        return resp;
      }).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          event.waitUntil(caches.open(VERSION).then(function (cache) { return cache.put(event.request, copy); }));
        }
        return resp;
      });
    })
  );
});
