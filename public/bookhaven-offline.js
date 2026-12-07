const scope = new URL(self.registration.scope);
const cacheName = 'bookhaven-offline-covers-v1:' + scope.pathname;

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'save-covers' || !Array.isArray(event.data.assets)) return;

  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const paths = new Set();
    for (const asset of event.data.assets) {
      if (typeof asset !== 'string') continue;
      const url = new URL(asset, scope);
      if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) continue;
      const path = url.pathname.slice(scope.pathname.length);
      if (path.startsWith('assets/') || path.startsWith('_expo/')) paths.add(url.href);
    }

    await Promise.all(Array.from(paths, async (url) => {
      if (!await cache.match(url)) await cache.add(url);
    }));
    await cache.add(new Request(scope, { cache: 'reload' }));
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  // Let the server serve new app versions; keep the last opened version available offline.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return await cache.match(scope.href) ?? Response.error();
    }));
    return;
  }

  const path = url.pathname.slice(scope.pathname.length);
  if (path.startsWith('assets/') || path.startsWith('_expo/')) {
    event.respondWith(caches.open(cacheName).then(async (cache) => {
      return await cache.match(request) ?? fetch(request);
    }));
  }
});
