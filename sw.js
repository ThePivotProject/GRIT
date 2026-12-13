const cacheName = 'grit-shell-v189';
const shell = ['./styles.css?v=164', './app.js?v=172','./hip-thrust-test.js?v=1','./exercise-instructions.js?v=1','./exercise-visuals.js?v=2','./speed-sessions.js?v=2','./family-records.js?v=22', './training.js?v=26','./workout-focus.js?v=19','./appointments.js?v=19','./private-dictation.js?v=18','./timed-workout.js?v=26', './coach-exercises.js?v=7', './anatomy.js?v=25','./sports-anatomy.js?v=17',
  './calendar.js', './config.js', './vendor/supabase.js', './fonts/barlow-condensed.woff2', './fonts/dm-sans.woff2', './fonts/instrument-serif-italic.woff2',
  './images/exercises/Bodyweight_Squat-0.jpg','./images/exercises/Bodyweight_Squat-1.jpg','./images/exercises/Butt_Lift_Bridge-0.jpg','./images/exercises/Butt_Lift_Bridge-1.jpg','./images/exercises/Close-Grip_Front_Lat_Pulldown-0.jpg','./images/exercises/Close-Grip_Front_Lat_Pulldown-1.jpg','./images/exercises/Dead_Bug-0.jpg','./images/exercises/Dead_Bug-1.jpg','./images/exercises/Dumbbell_Rear_Lunge-0.jpg','./images/exercises/Dumbbell_Rear_Lunge-1.jpg','./images/exercises/Face_Pull-0.jpg','./images/exercises/Face_Pull-1.jpg','./images/exercises/Farmers_Walk-0.jpg','./images/exercises/Farmers_Walk-1.jpg','./images/exercises/Front_Barbell_Squat-0.jpg','./images/exercises/Front_Barbell_Squat-1.jpg','./images/exercises/Front_Box_Jump-0.jpg','./images/exercises/Front_Box_Jump-1.jpg','./images/exercises/Goblet_Squat-0.jpg','./images/exercises/Goblet_Squat-1.jpg','./images/exercises/Incline_Push-Up-0.jpg','./images/exercises/Incline_Push-Up-1.jpg','./images/exercises/One-Arm_Dumbbell_Row-0.jpg','./images/exercises/One-Arm_Dumbbell_Row-1.jpg','./images/exercises/One_Arm_Lat_Pulldown-0.jpg','./images/exercises/One_Arm_Lat_Pulldown-1.jpg','./images/exercises/Pallof_Press-0.jpg','./images/exercises/Pallof_Press-1.jpg','./images/exercises/Plank-0.jpg','./images/exercises/Plank-1.jpg','./images/exercises/Pushups-0.jpg','./images/exercises/Pushups-1.jpg','./images/exercises/Romanian_Deadlift-0.jpg','./images/exercises/Romanian_Deadlift-1.jpg','./images/exercises/Russian_Twist-0.jpg','./images/exercises/Russian_Twist-1.jpg','./images/exercises/Side_Bridge-0.jpg','./images/exercises/Side_Bridge-1.jpg','./images/exercises/Single_Leg_Glute_Bridge-0.jpg','./images/exercises/Single_Leg_Glute_Bridge-1.jpg','./images/exercises/Sit-Up-0.jpg','./images/exercises/Sit-Up-1.jpg','./images/exercises/Split_Squats-0.jpg','./images/exercises/Split_Squats-1.jpg','./images/exercises/Standing_Calf_Raises-0.jpg','./images/exercises/Standing_Calf_Raises-1.jpg','./images/exercises/Step-up_with_Knee_Raise-0.jpg','./images/exercises/Step-up_with_Knee_Raise-1.jpg',
  './images/exercises/Ab_Roller-0.jpg','./images/exercises/Ab_Roller-1.jpg','./images/exercises/External_Rotation_with_Band-0.jpg','./images/exercises/External_Rotation_with_Band-1.jpg','./images/exercises/Band_Pull_Apart-0.jpg','./images/exercises/Band_Pull_Apart-1.jpg','./images/exercises/Barbell_Bench_Press_-_Medium_Grip-0.jpg','./images/exercises/Barbell_Bench_Press_-_Medium_Grip-1.jpg','./images/exercises/Dumbbell_Flyes-0.jpg','./images/exercises/Dumbbell_Flyes-1.jpg','./images/exercises/Chin-Up-0.jpg','./images/exercises/Chin-Up-1.jpg','./images/exercises/Push-Ups_-_Close_Triceps_Position-0.jpg','./images/exercises/Push-Ups_-_Close_Triceps_Position-1.jpg','./images/exercises/Dumbbell_Bench_Press-0.jpg','./images/exercises/Dumbbell_Bench_Press-1.jpg','./images/exercises/Dumbbell_Floor_Press-0.jpg','./images/exercises/Dumbbell_Floor_Press-1.jpg','./images/exercises/Dumbbell_Shoulder_Press-0.jpg','./images/exercises/Dumbbell_Shoulder_Press-1.jpg','./images/exercises/Dumbbell_Step_Ups-0.jpg','./images/exercises/Dumbbell_Step_Ups-1.jpg','./images/exercises/Flutter_Kicks-0.jpg','./images/exercises/Flutter_Kicks-1.jpg','./images/exercises/Bodyweight_Walking_Lunge-0.jpg','./images/exercises/Bodyweight_Walking_Lunge-1.jpg','./images/exercises/Incline_Dumbbell_Press-0.jpg','./images/exercises/Incline_Dumbbell_Press-1.jpg','./images/exercises/Wide-Grip_Lat_Pulldown-0.jpg','./images/exercises/Wide-Grip_Lat_Pulldown-1.jpg','./images/exercises/Wide-Grip_Lat_Pulldown-0.jpg','./images/exercises/Wide-Grip_Lat_Pulldown-1.jpg','./images/exercises/Seated_Cable_Rows-0.jpg','./images/exercises/Seated_Cable_Rows-1.jpg','./images/exercises/One_Arm_Floor_Press-0.jpg','./images/exercises/One_Arm_Floor_Press-1.jpg','./images/exercises/Freehand_Jump_Squat-0.jpg','./images/exercises/Freehand_Jump_Squat-1.jpg','./images/exercises/Bodyweight_Walking_Lunge-0.jpg','./images/exercises/Bodyweight_Walking_Lunge-1.jpg',
  './images/pivot-interior.jpg','./images/grit-background-portrait.jpg','./images/grit-curiosity-banner.png','./images/grit-placeholder-square.jpg','./images/athlete-front.webp','./images/athlete-back.webp',
  './images/stances/pitching.webp','./images/stances/softball-pitching-mid.webp','./images/stances/hitting.webp','./images/stances/catching.webp','./images/stances/fielding.webp',
  './images/anatomy-softball-athlete.webp','./images/anatomy-baseball-athlete.webp','./images/anatomy-softball-back.webp','./images/anatomy-baseball-back.webp',
  './images/anatomy-muscle-rear-side.png','./images/anatomy-softball-pitching.jpg','./images/anatomy-softball-hitting.webp','./images/anatomy-softball-fielding.webp','./images/anatomy-softball-catching.webp','./images/anatomy-baseball-pitching.webp','./images/anatomy-baseball-hitting.webp','./images/anatomy-baseball-fielding.webp','./images/anatomy-baseball-catching.webp',
  './images/anatomy-speed-acceleration.webp','./images/anatomy-speed-sprint.webp','./images/anatomy-speed-cutting.webp',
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
self.addEventListener('push', event => {
  event.waitUntil((async()=>{
    let message={};
    try { message=event.data?.json()||{}; } catch { message={body:event.data?.text()||''}; }
    await self.registration.showNotification(String(message.title||'GRIT update').slice(0,100),{
      body:String(message.body||'A new update is available in your GRIT family portal.').slice(0,300),
      icon:new URL('./icon-192.png',self.registration.scope).href,
      badge:new URL('./icon-192.png',self.registration.scope).href,
      tag:message.tag||'grit-family-update',
      data:{url:new URL('./#portal',self.registration.scope).href},
    });
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of clients) client.postMessage({type:'grit-notification'});
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const target=new URL('./#portal',self.registration.scope).href;
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of clients) {
      if(client.url.startsWith(self.registration.scope)&&'focus'in client) { await client.focus(); client.navigate?.(target); return; }
    }
    if(self.clients.openWindow) await self.clients.openWindow(target);
  })());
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
