import { findColorMarkers } from './jump-photo.js?v=11';

export const motionTests = {
  hipthrust: {
    name:'Smith machine hip thrust · estimated bar acceleration',
    target:'Use a steady side view, one visible green marker on the bar or plate, and two red markers 45 cm apart along the bar’s rising path. Keep all markers in the same plane. The test estimates average acceleration across one marked rise; it does not detect all repetitions or measure force.',
    rising:true,
    acceleration:true,
  },
  swing: {
    name:'Swing segment average speed',
    target:'Use a single bright green point already visible on the bat, with a fixed side view of its travel. A known bat length can serve as a ruler in a side-on calibration frame.',
  },
  medball: {
    name:'Medicine ball segment average speed',
    target:'Use a bright green medicine ball and a fixed side view of its travel.',
  },
  first: {
    name:'First-step segment time',
    target:'Use a bright green marker on the athlete’s clothing near the hip. Place the gates close enough to isolate the opening step.',
    timed:true,
  },
  accel: {
    name:'First-step acceleration estimate',
    target:'Use the same side-on first-step setup. The green hip marker must stay visible between both red gates.',
    acceleration:true,
  },
  leg: {
    name:'Leg-drive segment time',
    target:'Use a bright green marker near the hip and set the gates across the part of the drive you want to time.',
    timed:true,
  },
  segment: {
    name:'Other segment average speed',
    target:'Choose one visible bright green point that travels past both gates in the same plane.',
  },
};

function crossed(samples, gate, direction, after) {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i-1], b = samples[i];
    if (b.t - a.t > .045 || direction * (b.u-a.u) <= 0 || a.t < after) continue;
    if (direction*(a.u-gate) > 0 || direction*(b.u-gate) < 0) continue;
    const ratio = (gate-a.u)/(b.u-a.u);
    const lateral = a.v + ratio*(b.v-a.v);
    if (Math.abs(lateral) <= .6) return a.t + ratio*(b.t-a.t);
  }
  return null;
}

export function gateMeasurement(samples, red, inches, timeMultiplier = 1, rising = false) {
  if (!Number.isFinite(inches) || inches <= 0) throw new Error('Enter the distance between the red gates.');
  if (!Number.isFinite(timeMultiplier) || timeMultiplier <= 0) throw new Error('Enter a valid footage time scale.');
  if (red.length !== 2) throw new Error('Place two visible red gate markers in the clip.');
  const [a,b] = red;
  const dx = b.x-a.x, dy = b.y-a.y;
  const lengthSquared = dx*dx + dy*dy;
  if (lengthSquared < 400) throw new Error('Separate the gates more in the camera view.');
  const projected = samples.map(({point,t})=>({
    t,
    u:((point.x-a.x)*dx + (point.y-a.y)*dy)/lengthSquared,
    v:((point.y-a.y)*dx - (point.x-a.x)*dy)/lengthSquared,
  }));
  if (rising && Math.abs(dy) < Math.abs(dx)) throw new Error('Align both red markers vertically along the bar’s path.');
  const directions = rising ? [-Math.sign(dy)] : [1,-1];
  const passes = directions.map(direction => {
    const start = crossed(projected,direction === 1 ? 0 : 1,direction,-Infinity);
    const finish = start === null ? null : crossed(projected,direction === 1 ? 1 : 0,direction,start);
    const middle = start === null ? null : crossed(projected,.5,direction,start);
    return start === null || finish === null ? null : { start,finish,middle };
  }).filter(Boolean).sort((x,y)=>x.start-y.start);
  if (!passes.length) throw new Error('Could not follow one green marker across both gates. Try a tighter clip with a clearer marker and a steady camera.');
  const {start,finish,middle} = passes[0];
  const seconds = (finish-start)*timeMultiplier;
  if (seconds <= 0) throw new Error('The gate crossings were too close together to time.');
  const meters = inches*.0254;
  const earlyTime = middle === null ? 0 : (middle-start)*timeMultiplier;
  const lateTime = middle === null ? 0 : (finish-middle)*timeMultiplier;
  const acceleration = earlyTime >= .04 && lateTime >= .04
    ? (meters/2/lateTime - meters/2/earlyTime)/(seconds/2) : null;
  return { start, finish, seconds, speed:meters/seconds, acceleration };
}

function waitForMedia(video,event,action) {
  return new Promise((resolve,reject) => {
    const timeout = setTimeout(() => end(new Error('The clip took too long to read. Try a shorter clip.')), 4000);
    const finish = () => end();
    const failed = () => end(new Error('This browser could not read the selected video.'));
    function end(error) {
      clearTimeout(timeout);
      video.removeEventListener(event,finish);
      video.removeEventListener('error',failed);
      if (error) reject(error);
      else resolve();
    }
    video.addEventListener(event,finish,{once:true});
    video.addEventListener('error',failed,{once:true});
    try { action(); } catch(error) { end(error); }
  });
}

export async function scanMotion(source, { start = 0, end, inches, multiplier, rising }, update, shouldContinue) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    await waitForMedia(video,'loadeddata',() => { video.src = source; });
    const cap = Math.min(video.duration-.005, end ?? video.duration);
    if (!Number.isFinite(cap) || start < 0 || cap <= start || cap-start > 8) {
      throw new Error('Use a clip of up to 8 seconds or choose a shorter window under Clip options.');
    }
    const width = Math.min(480,video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(width*video.videoHeight/video.videoWidth);
    const context = canvas.getContext('2d',{willReadFrequently:true});
    const samples = [];
    let red = [];
    const steps = Math.ceil((cap-start)*120);
    for (let i=0;i<=steps;i++) {
      if (!shouldContinue()) throw new Error('Measurement stopped.');
      const time = start+(cap-start)*i/steps;
      if (Math.abs(video.currentTime-time) > .002) {
        await waitForMedia(video,'seeked',() => { video.currentTime=time; });
      }
      context.drawImage(video,0,0,canvas.width,canvas.height);
      const markers=findColorMarkers(context.getImageData(0,0,canvas.width,canvas.height));
      if (!red.length && markers.red.length===2) red=markers.red;
      if (markers.green.length===1) samples.push({t:time,point:markers.green[0]});
      if (i%12===0) update(Math.round(i/steps*100));
    }
    return gateMeasurement(samples,red,inches,multiplier,rising);
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}
