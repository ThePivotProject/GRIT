const cacheName = 'grit-shell-v8';
const shell = ['./styles.css?v=7', './app.js?v=8', './training.js?v=7', './coach-exercises.js?v=7', './anatomy.js', './sports-anatomy.js',
  './calendar.js', './config.js', './vendor/supabase.js', './fonts/barlow-condensed.woff2', './fonts/dm-sans.woff2', './fonts/instrument-serif-italic.woff2',
  './images/grit-collage.webp','./images/stadium.webp','./icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './manifest.webmanifest',
  './images/movements/softball-pitching.webp',
  './images/movements/softball-hitting.webp',
  './images/movements/softball-fielding.webp',
  './images/movements/softball-catching.webp',
  './images/movements/baseball-pitching.webp',
  './images/movements/baseball-hitting.webp',
  './images/movements/baseball-fielding.webp',
  './images/movements/baseball-catching.webp',
  './images/movements/speed-acceleration.webp',
  './images/movements/speed-sprint.webp',
  './images/movements/speed-cutting.webp'];
const allowed = new Set(shell.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const entry = new URL('./', self.registration.scope);
    const versioned = new URL(entry);
    versioned.searchParams.set('shell', cacheName);
    const document = await fetch(versioned, { cache:'reload' });
    if (!document.ok) throw new Error('Unable to install the GRIT shell.');
    await cache.put(entry, document);
    await cache.addAll(shell.map(path => new Request(new URL(path, self.registration.scope), { cache:'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('grit-shell-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const navigation = request.mode === 'navigate' && request.url.startsWith(self.registration.scope);
  if (!navigation && !allowed.has(request.url)) return;
  event.respondWith(fetch(request, { cache:navigation ? 'reload' : 'no-cache' }).catch(async () => {
    const cache = await caches.open(cacheName);
    const response = await cache.match(navigation ? './' : request);
    return response || Response.error();
  }));
});
