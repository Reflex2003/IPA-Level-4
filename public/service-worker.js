const CACHE_NAME = 'ipa-shell-v20';
const APP_SHELL = [
  '/',
  '/offline.html',
  '/styles.css',
  '/vision-engine.js',
  '/model-manager.js',
  '/model-chat.js',
  '/app.js',
  '/ipa-batch4.js',
  '/manifest.webmanifest',
  '/icon.svg',
  '/ipa-avatar.png',
  '/ipa-face-avatar.jpg',
  '/ipa-face-avatar.mp4',
  '/nyumbani-savannah.jpg',
  '/theme-forest.jpg',
  '/theme-arctic.jpg',
  '/theme-graphite.jpg',
  '/theme-mombasa.jpg',
  '/theme-nairobi.jpg',
  '/theme-maasai.jpg',
  '/theme-coffee.jpg',
  '/theme-galaxy.jpg',
  '/theme-greengold.jpg',
  '/theme-lakesunset.jpg',
  '/ipa-icon-192.png',
  '/ipa-icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const results = await Promise.allSettled(APP_SHELL.map((url) => cache.add(url)));
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length) console.warn(`IPA shell: ${failed.length} asset(s) not cached (theme photo may not exist yet).`);
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('ipa-shell-') && name !== CACHE_NAME).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  const isShellAsset = APP_SHELL.includes(url.pathname);
  if (request.mode !== 'navigate' && !isShellAsset) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && isShellAsset) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') return (await caches.match('/offline.html')) || Response.error();
      return Response.error();
    }
  })());
});
