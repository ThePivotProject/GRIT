const cacheName = 'grit-shell-v5';
const shell = ['./', './styles.css', './app.js', './training.js', './anatomy.js', './sports-anatomy.js',
  './calendar.js', './config.js', './vendor/supabase.js', './fonts/barlow-condensed.woff2', './fonts/dm-sans.woff2', './fonts/instrument-serif-italic.woff2',
  './images/grit-collage.webp','./images/stadium.webp','./images/anatomy-0.webp','./images/anatomy-1.webp','./icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './manifest.webmanifest'];
const allowed = new Set(shell.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys =>
  Promise.all(keys.filter(key => key.startsWith('grit-shell-') && key !== cacheName).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate' && event.request.url.startsWith(self.registration.scope)) {
    event.respondWith(fetch(event.request).catch(() => caches.open(cacheName).then(cache => cache.match('./'))));
  } else if (allowed.has(event.request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(event.request)) || fetch(event.request)));
  }
});
