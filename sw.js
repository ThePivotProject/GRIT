const cacheName = 'grit-shell-v49';
const shell = ['./styles.css?v=44', './app.js?v=44','./speed-sessions.js?v=1','./family-records.js?v=21', './training.js?v=20','./workout-focus.js?v=19','./appointments.js?v=18','./private-dictation.js?v=18','./timed-workout.js?v=20', './coach-exercises.js?v=7', './anatomy.js?v=16', './jump-photo.js?v=11','./motion-test.js?v=22', './sports-anatomy.js?v=16',
  './calendar.js', './config.js', './vendor/supabase.js', './fonts/barlow-condensed.woff2', './fonts/dm-sans.woff2', './fonts/instrument-serif-italic.woff2',
  './images/grit-background-approved.webp','./images/grit-collage-clean.webp','./images/grit-stadium-no-runner.webp','./images/center-athlete-landmine.webp','./images/softball-pitcher-cutout.webp','./images/grit-collage-updated.webp','./images/baseball-hitter-cutout.webp','./images/grit-collage-muted.webp','./images/athlete-front.webp','./images/athlete-back.webp',
  './images/exercise-mobility.webp','./images/exercise-rotational.webp','./images/exercise-single-leg.webp','./images/exercise-speed.webp','./images/exercise-core.webp','./images/exercise-upper.webp','./images/exercise-sport.webp',
  './images/stances/pitching.webp','./images/stances/softball-pitching-mid.webp','./images/stances/hitting.webp','./images/stances/catching.webp','./images/stances/fielding.webp',
  './icon.svg','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./manifest.webmanifest'];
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
