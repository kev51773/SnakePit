
const cacheName = 'snake-pit-v1';
const assets = [
  '/',
  '/index.html',
  '/style.css',
  '/game.js',
  '/graphics.js',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', installEvent => {
  installEvent.waitUntil(
    caches.open(cacheName).then(cache => {
      return cache.addAll(assets);
    })
  );
});

self.addEventListener('fetch', fetchEvent => {
  fetchEvent.respondWith(
    caches.match(fetchEvent.request).then(res => {
      return res || fetch(fetchEvent.request);
    })
  );
});
