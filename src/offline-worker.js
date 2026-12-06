/* CACHE and ASSETS are embedded by scripts/offline.mjs for each build. */
self.addEventListener('install',event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await Promise.all(Object.entries(ASSETS).map(async ([path,type]) => {
        const response = await fetch(path,{cache:'reload'});
        if (!response.ok || (type && !response.headers.get('content-type')?.includes(type)))
          throw new Error('Offline asset unavailable: '+path);
        await cache.put(path,response);
      }));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('after-hours-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function offlinePage() {
  const cached = await (await caches.open(CACHE)).match('/index.html');
  if (!cached) return Response.error();
  // Hosts can redirect /index.html to /. Give the offline navigation a fresh response.
  return new Response(await cached.blob(),{headers:{'content-type':'text/html; charset=utf-8'}});
}

self.addEventListener('fetch',event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (event.request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(fetch(event.request).catch(offlinePage));
  } else if (Object.hasOwn(ASSETS,url.pathname)) {
    event.respondWith((async () => (await caches.open(CACHE)).match(url.pathname))().then(cached => cached ?? fetch(event.request)));
  }
});
