const CACHE = 'koy-ve-zindan-1473b19c3a';
const FILES = ["./","ada.js","animasyon.js","dokunmatik.js","game.js","genis.js","kahraman.js","kiyafetler.js","patron.js","pixel.js","ses.js","sprites.js","world.js","index.html","yerel.js","simge-192.png","simge-512.png","manifest.json"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith('koy-ve-zindan-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  // Oda sunucusuna giden istekler önbelleğe uğramadan geçer
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
