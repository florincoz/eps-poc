const cacheName = 'eventcore-wallet-v1';
const developmentAsset = /^\/(?:src\/|@(?:vite|fs|id)\/|@react-refresh$)/;
const bundledAsset = /^\/assets\/[\w.-]+$/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'save-wallet' || !Array.isArray(event.data.assets)) return;
  const assets = event.data.assets.filter((asset) => {
    if (typeof asset !== 'string' || !asset.startsWith('/')) return false;
    const url = new URL(asset, self.location.origin);
    return url.origin === self.location.origin && (bundledAsset.test(url.pathname)
      || (event.data.development === true && developmentAsset.test(url.pathname)));
  });
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(['/tickets', '/favicon.svg', ...assets])).then(
    () => event.ports[0]?.postMessage('ready'), () => event.ports[0]?.postMessage('failed'),
  ));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate' && /^\/tickets\/?$/.test(url.pathname)) {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match('/tickets')) ?? Response.error()));
  } else if (bundledAsset.test(url.pathname) || url.pathname === '/favicon.svg') {
    event.respondWith(caches.match(event.request, { ignoreVary: true }).then((cached) => cached ?? fetch(event.request)));
  } else if (developmentAsset.test(url.pathname)) {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match(event.request, { ignoreVary: true })) ?? Response.error()));
  }
});
