const CACHE = 'ollinger-inventur-v1';

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './materials.js',
  './app.js','./config.js','./inventory.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key.startsWith('ollinger-inventur-') && key !== CACHE)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !ASSETS.some(path=>new URL(path,self.registration.scope).href===event.request.url)) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if(!response.ok) return response;
        const copy = response.clone();

        caches.open(CACHE).then(cache => {
          cache.put(event.request, copy);
        });

        return response;
      })
      .catch(() =>
        caches.match(event.request,{cacheName:CACHE})
          .then(cached => cached || (event.request.mode==='navigate' ? caches.match('./index.html',{cacheName:CACHE}) : Response.error()))
      )
  );
});
