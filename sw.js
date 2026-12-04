const build = {"release":"7aaaf70ea61f3c0f7d91","dataVersion":"2.0.1","shell":["index.html","manifest.webmanifest","piggymi.webp","app-192.png","app-512.png","apple-touch-icon.png","assets/index-Bi0Rxb-4.css","assets/index-DxmsbNOS.js","hanzi/6c38.json","hanzi/6c34.json","hanzi/597d.json","hanzi/884c.json","hanzi/9f8d.json"]};
const scope = new URL(self.registration.scope);
const absolute = path => new URL(path, scope).href;
const cachePrefix = `piggymi-stroke:${encodeURIComponent(scope.pathname)}:`;
const shellCache = `${cachePrefix}shell:${build.release}`;
const dataCache = `${cachePrefix}hanzi:${build.dataVersion}`;
const entry = absolute('index.html');
const shellAssets = new Set(build.shell.map(absolute));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellCache);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const requests = build.shell.map(path =>
        new Request(absolute(path), { cache: 'reload', signal: controller.signal }));
      await cache.addAll(requests);
    } finally {
      clearTimeout(timer);
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE' && event.source?.url.startsWith(scope.href)) {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(cachePrefix) && key !== shellCache && key !== dataCache)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function serveShell(target, fallback) {
  const cache = await caches.open(shellCache);
  return await cache.match(target) ?? fetch(fallback);
}

async function serveHanzi(request) {
  const seed = await (await caches.open(shellCache)).match(request);
  if (seed) return seed;
  const cache = await caches.open(dataCache);
  const stored = await cache.match(request);
  if (stored) return stored;

  let response;
  try {
    response = await fetch(request);
  } catch {
    return new Response(null, { status: 503, headers: { 'X-Piggymi-Offline': '1' } });
  }
  if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return;

  const url = new URL(request.url);
  const path = url.pathname.slice(scope.pathname.length);
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) {
    event.respondWith(serveShell(entry, request));
  } else if (/^hanzi\/[a-f0-9]+\.json$/.test(path)) {
    event.respondWith(serveHanzi(request));
  } else if (shellAssets.has(url.href)) {
    event.respondWith(serveShell(request, request));
  }
});
