import {guestReportMarkup,guestReportDocument} from './turf-guest-report.js?v=1';
import {assessmentMarkup,bindAssessment} from './turf-assessment-ui.js?v=3';
import {createAssessmentStore} from './turf-assessment-store.js?v=2';
import {suggestCorrectivePlan} from './turf-corrective-plan.js?v=1';
import { exercisePhotos } from './exercise-photos.js?v=1';
import { PERFORMANCE_UNLOCK_BADGES, GRIT_RANKS, rankForXP, badgeMatches, parseBlueprintNotes, matchBlueprintAthlete, groupPerformanceByUnit } from './blueprint-engine.js?v=4';
import { circuitMarkup, bindCircuit } from './performance-circuit.js?v=1';
import { invoiceAmount, invoiceCents, invoiceDraft } from './family-records.js?v=22';
import { movementFocus, sessionFocus } from './workout-focus.js?v=19';
import { nextSession } from './appointments.js?v=19';
import { startNativeDictation, startLocalDictation } from './private-dictation.js?v=18';
import { makeTimedWorkout, timedBrief } from './timed-workout.js?v=23';
import { coachCategories, coachExercises } from './coach-exercises.js?v=7';
import { url, key } from './config.js';
import { addedCore, categories, exercises, makePlan, workoutBrief, workoutFocus } from './training.js?v=23';
import { muscles, muscleLoad, muscleCapacity, muscleEngagement, athleteRegions, sportMovementFigures, muscleLabels } from './anatomy.js?v=25';
import { oneRepBarSpeed } from './hip-thrust-test.js?v=1';
import { sportAnatomy } from './sports-anatomy.js?v=17';
import { speedSessions, changeOfDirectionGuide } from './speed-sessions.js?v=1';
import { stepsForExercise } from './exercise-instructions.js?v=1';
import { calendarConnect } from './calendar.js';

const rememberKey = 'grit-remember-device';
const homeScreenPromptDismissedKey = 'grit-home-screen-prompt-dismissed-v2';
const authSessionKey = 'sb-' + new URL(url).hostname.split('.')[0] + '-auth-token';
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
});
const safeStorage = (store,method,...args) => {
  try { return window[store][method](...args); } catch { return null; }
};
const rememberDevice = () => safeStorage('localStorage','getItem',rememberKey) === 'yes';
const setRemember = value => safeStorage('localStorage',value ? 'setItem' : 'removeItem',rememberKey,'yes');
const authStorage = {
  getItem(key) {
    return (rememberDevice() && safeStorage('localStorage','getItem',key)) ||
      safeStorage('sessionStorage','getItem',key);
  },
  setItem(key,value) {
    if (rememberDevice()) {
      safeStorage('localStorage','setItem',key,value);
      if (safeStorage('localStorage','getItem',key) === value) {
        safeStorage('sessionStorage','removeItem',key);
        return;
      }
    }
    safeStorage('sessionStorage','setItem',key,value);
    safeStorage('localStorage','removeItem',key);
  },
  removeItem(key) {
    safeStorage('sessionStorage','removeItem',key);
    safeStorage('localStorage','removeItem',key);
  },
};
const db = window.supabase.createClient(url, key, {
  auth: { storage:authStorage, storageKey:authSessionKey, flowType:'implicit', detectSessionInUrl:false, autoRefreshToken:true },
  global: { fetch: (input, options) => fetch(input, { ...options, cache: 'no-store' }) },
});
const $ = (id) => document.getElementById(id);
const escape = (value = '') => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const fmt = (date) => new Intl.DateTimeFormat(undefined, { month:'short', day:'numeric', year:'numeric' }).format(new Date(date));
const today = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0,10);
};
const gritWeekStart = () => {
  const date = new Date(dayAtAppZone(Date.now()) + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  const year=date.getUTCFullYear(), month=String(date.getUTCMonth()+1).padStart(2,'0'), day=String(date.getUTCDate()).padStart(2,'0');
  return `${year}-${month}-${day}`;
};
const appTimeZone = 'America/Detroit';
const dayAtAppZone = value => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:appTimeZone,year:'numeric',month:'2-digit',day:'2-digit'})
    .formatToParts(new Date(value)).map(({type,value:part})=>[type,part]));
  return parts.year+'-'+parts.month+'-'+parts.day;
};
const sessionTimeLabel = value => new Intl.DateTimeFormat(undefined,{timeZone:appTimeZone,hour:'numeric',minute:'2-digit'}).format(new Date(value));
const names = { home:'Home', assessment:'Guest Assessment', turf:'GRIT on Turf', about:'About GRIT', roster:'Athlete roster', program:'GRIT Training', session:'Session floor',
  library:'Exercise library', anatomy:'GRIT Anatomy', potential:'Pathways', challenges:'Challenges & Leaders', lab:'Performance Lab', portal:'Family portal', display:'Gym display',
  profile:'Athlete profile', dashboard:'My GRIT home', 'athlete-preview':'Athlete view preview' };
const athleteGoalPrompts = [
  ['speed','I want to get faster'],['strength','I want to get stronger'],['quickness','I want to be quicker'],
  ['hitting','I want to hit harder'],['throw-speed','I want to throw faster'],['throw-consistency','I want to throw more consistently'],
];
const featuredQuote={quote:'Talent is insignificant. I know a lot of talented ruins. Beyond talent lie all the usual words; discipline, structure, effort. But most of all, endurance.',by:'James Baldwin'};
function athleteCuriosityMarkup(previewMode=false) {
  const links=athleteGoalPrompts.map(([goal,label])=>{
    const destination=previewMode ? '#athlete-preview/potential/'+goal : '#potential/'+goal;
    return '<a href="'+destination+'">'+escape(label.replace(/^I want to /,''))+'<span aria-hidden="true">↗</span></a>';
  }).join('');
  return '<section class="athlete-curiosity" aria-labelledby="athlete-curiosity-title"><div class="eyebrow">START WITH CURIOSITY</div><h2 id="athlete-curiosity-title">What are you curious about?</h2><p>Pick a direction to explore. Your coach can help shape it into a plan for you.</p><div class="athlete-curiosity-grid">'+links+'</div></section>';
}
const madDawgAthleteId = 'c67c87e6-a2fa-4a29-bb86-ad67d260e7b6';
const route = () => {
  const name = location.hash.slice(1).split('/')[0];
  if (!Object.hasOwn(names,name)) return isAthlete() ? (profiles.length ? 'home' : 'portal') : 'home';
  if (name==='portal'&&isAthlete()) return 'profile';
  if (name==='athlete-preview'&&!isCoach()) return isAthlete()?'profile':user?'portal':'home';
  if (name==='profile') {
    if (!user) return 'home';
    if (isCoach()) {
      if (!coached().length) return 'roster';
      if (!coached().some(item=>item.id===selected)) selected=coached()[0].id;
    } else if (!profiles.length) return 'portal';
    else {
      const profileFromRoute=location.hash.split('/')[1];
      if (isAthlete()) selected=profiles[0].id;
      else if(profiles.some(item=>item.id===profileFromRoute)) selected=profileFromRoute;
      else if (!profiles.some(item=>item.id===selected)) selected=profiles[0].id;
    }
  }
  if (user && !isCoach() && ['roster','session','lab','display','athlete-preview','assessment'].includes(name)) return isAthlete() ? 'home' : 'portal';
  if (user && !isCoach() && name==='program') return isAthlete() ? 'program' : 'portal';
  if (user && isCoach() && name === 'athlete-preview') return name;
  return name;
};
const get = async (request) => {
  const { data, error } = await request;
  if (error) throw error;
  return data;
};
const explain = (error) => error?.code === '42501' ? 'Your account does not have permission for this action.' :
  error?.message || 'The action could not be completed.';
let user = null;
let authReady = false;
let profiles = [];
let selected = '';
let pairing = '';
let preview = [];
let planOwner = '';
let workoutAthleteIntent = '';
let pendingVoiceWorkoutText = '';
let lastSavedPlan = null;
let programTemplateRows = [];
let liveSessionPlan = null;
let calendarEvents = [];
let videoUrl = '';
let profilePhotoPreviewUrl = '';
let recognition;
let commandRecognition;
let commandLocalHandle;
let commandListening = false;
let commandMode = 'commands';
let commandWorkoutBuffer = '';
let commandWorkoutTimer;
let displayIdentity = { athlete_name:'', athlete_context:'', athlete_photo_url:'', session_title:'', next_session:'', workout_display:[], score_message:'', score_deductions:0, score_bonus:0, session_prompt_state:'idle', session_prompts:[], homework_display:[], grit_run_name:'GRIT Run', grit_run_duration:30, grit_run_status:'idle', grit_run_started_at:null, grit_run_elapsed_ms:0 };
let displayRead = { token: '', lastRequest: 0, state: null };
let sessionScoreSyncInterval = 0;
let displayScoreWrites = Promise.resolve();
let gritRun = { status:'idle', athleteId:'', runName:'GRIT Run', duration:30, startedAt:null, elapsedMs:0, completed:false };
let displayRunSoundEnabled = false;
let lastDisplayRunCue = '';
let timer = { phase:'rest', ends_at:null, seconds:45, feedback:'none' };
const dimensions = {
  effort:'Effort matched to today’s energy and readiness, not volume or hype.',
  attitude:'Willingness to engage, communicate, and keep working with safe adjustments.',
  resilience:'Resilience and elasticity: after any outcome, reset quickly and take the next step.',
};
const dimensionNames = Object.keys(dimensions);
const dimensionLabels = { effort:'Effort',attitude:'Willingness',resilience:'Resilience + elasticity' };
const feedbackCopy = { none:'', effort:'Bring purpose to every rep.', focus:'Reset and refocus.', resilience:'Any outcome. Reset quickly. Keep going.' };
let scoreScale = { max:50, start:20, step:1 };
const startingScores = () => ({ effort:0, attitude:0, resilience:0 });
let scoreDeductions = 0;
let scoreBonus = 0;
let scores = startingScores();
let scoreAthlete = '';

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('grit-timer') : null;
const isCoach = () => user?.app_metadata?.role === 'coach';
const isAthlete = () => user?.app_metadata?.role === 'athlete';
const isFamily = () => Boolean(user && !isCoach() && !isAthlete());
const isStandaloneApp = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
function familyHomeScreenPrompt() {
  if (!user || isCoach() || isStandaloneApp() || safeStorage('localStorage','getItem',homeScreenPromptDismissedKey) === 'yes') return '';
  const appleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return `<aside class="family-install-card" id="family-install-card" aria-labelledby="family-install-title">
    <div class="family-install-copy"><span class="eyebrow">APP TIP</span><strong id="family-install-title">Keep GRIT one tap away.</strong></div>
    <div class="family-install-actions"><button id="family-install-action" type="button" aria-expanded="false" aria-controls="family-install-steps">Add to Home Screen</button><button id="family-install-later" type="button" class="secondary">Later</button></div>
    <div id="family-install-steps" class="family-install-steps" hidden><ol>
      ${appleMobile ? '<li>In Safari, tap the <strong>Share</strong> button (the square with an arrow).</li><li>Scroll the menu and choose <strong>Add to Home Screen</strong>.</li>' : '<li>Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>.</li>'}
      <li>Tap <strong>Add</strong> or <strong>Install</strong>. Open GRIT later from its new Home Screen icon.</li>
    </ol></div>
  </section>`;
}
function familyNotificationsMarkup() {
  if (!isFamily()) return '';
  return `<section class="panel family-notifications" aria-labelledby="family-notifications-title">
    <div class="eyebrow">GRIT UPDATES</div><h2 id="family-notifications-title">Family notifications</h2>
    <p>Opt in to receive coach updates for your linked athlete. You can turn alerts off any time.</p>
    <div class="actions"><button id="family-notifications-toggle" type="button">Turn on notifications</button></div>
    <p id="family-notifications-status" class="field-help" role="status">Notifications are optional. On iPhone, open GRIT from your Home Screen to enable push alerts.</p>
    <details class="family-notification-history"><summary>Recent updates</summary><div id="family-notification-feed"><p>Loading updates…</p></div></details>
  </section>`;
}
function coachNotificationsMarkup() {
  if (!isCoach()) return '';
  return `<section class="panel coach-notifications"><details class="coach-notification-history">
      <summary><span><span class="eyebrow">COACH UPDATES</span><strong>Recent family notifications</strong></span><span class="disclosure-hint">Open / close</span></summary>
      <div id="coach-notification-history-list"><p>Loading recent updates…</p></div>
    </details>
    <details class="coach-notification-compose"><summary><span><span class="eyebrow">FAMILY COMMUNICATION</span><strong>Send a family update</strong></span><span class="disclosure-hint">Compose</span></summary>
      <p>Choose an athlete to notify their linked family accounts. Updates appear in the family portal; opted-in devices also receive a push alert. Keep lock-screen messages general and avoid medical or private details.</p>
      <form id="coach-notification-form" class="coach-notification-form">
        <label>Athlete<select name="athlete_id" required>${athletes()}</select></label>
        <label>Classification<select name="classification" required><option value="">Choose one</option><option value="urgent">Urgent</option><option value="news">News</option></select></label>
        <label>Headline<input name="title" maxlength="90" required placeholder="A quick GRIT update"></label>
        <label>Message<textarea name="body" maxlength="300" rows="3" required placeholder="Share a brief update with the family"></textarea></label>
        <button type="submit">Send urgent or news update</button><p id="coach-notification-status" class="field-help" role="status">Only messages classified as Urgent or News are sent. Standard assignments do not send family alerts.</p>
      </form>
    </details>
  </section>`;
}
function bindFamilyHomeScreenPrompt() {
  const card = $('family-install-card');
  if (!card) return;
  listen('family-install-action','click',async () => {
    const steps = $('family-install-steps');
    if (deferredInstallPrompt) {
      const installPrompt = deferredInstallPrompt;
      deferredInstallPrompt = null;
      try {
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          safeStorage('localStorage','setItem',homeScreenPromptDismissedKey,'yes');
          card.remove();
          return;
        }
      } catch { /* Keep the manual Home Screen steps available as a fallback. */ }
    }
    if (steps) { steps.hidden = false; $('family-install-action')?.setAttribute('aria-expanded','true'); }
  });
  listen('family-install-later','click',() => {
    safeStorage('localStorage','setItem',homeScreenPromptDismissedKey,'yes');
    card.remove();
  });
}
const coached = () => isCoach() ? profiles.filter(profile => profile.coach_id === user.id) : [];
const shareUrl = 'https://thepivotproject.github.io/GRIT/';
const shareButton = '<button id="share-grit" class="secondary" type="button"><strong class="share-logo" aria-hidden="true">GRIT<span>.</span></strong> Share link</button>';
const heading = (title, text = '') => `<h1 class="page-title">${title}</h1>${text ? `<p>${text}</p>` : ''}`;
const prompt = () => user ? 'No athletes are assigned to your coach account.' : 'Sign in with a coach account to save and manage athlete records.';
const athletes = (list = coached()) => `<option value="">Choose an athlete</option>${list.map(a =>
  `<option value="${escape(a.id)}" ${selected === a.id ? 'selected' : ''}>${escape(a.display_name)}</option>`).join('')}`;
function announce(message = '') { $('notice').textContent = message; }

async function cleanProfilePhoto(file) {
  if (!('createImageBitmap' in window)) throw new Error('This browser cannot safely prepare the photo. Save it as a new JPEG without location metadata, then try again.');
  const bitmap = await createImageBitmap(file,{imageOrientation:'from-image'});
  const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1,Math.round(bitmap.width*scale));
  canvas.height = Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.86));
  if (!blob) throw new Error('The selected photo could not be prepared. Try another image.');
  return new File([blob],'athlete-profile.jpg',{type:'image/jpeg',lastModified:Date.now()});
}

function athleteHomeMarkup(profile, previewMode = false, includeSelector = true) {
  const routeFor = section => previewMode ? `#athlete-preview/${section}` : ({home:'#home',profile:'#profile',training:'#program',progress:'#profile',challenges:'#challenges',anatomy:'#anatomy',potential:'#potential',library:'#library'}[section]||'#home');
  const selfBuildLink = routeFor('training');
  const selector = previewMode && isCoach() && includeSelector ? `<label class="athlete-preview-select">Preview athlete<select id="athlete-preview-profile">${coached().map(item=>
    `<option value="${escape(item.id)}" ${item.id===profile?.id?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label>` : '';
  return `<section class="athlete-home-hero">
    ${previewMode ? `<div class="eyebrow">${isCoach()?'ATHLETE VIEW PREVIEW · COACH TOOLS HIDDEN':'ATHLETE HOME PREVIEW · SAMPLE VIEW'}</div>` : '<div class="eyebrow">YOUR GRIT HOME</div>'}
    ${selector}<h1 class="blueprint-home-title">Your GRIT Blueprint</h1><p>${escape(profile?.display_name||'Athlete')} · ${escape([profile?.sport,profile?.position].filter(Boolean).join(' · ')||'Your sport')}</p><button type="button" class="secondary" id="blueprint-guide-open">? Blueprint Guide</button>
    <div id="athlete-blueprint-content"><p>Loading your coach’s Blueprint…</p></div>
    <div class="actions"><a class="button" href="${routeFor('training')}">Open your training →</a><a class="button secondary" href="#turf">Explore GRIT on Turf</a></div>
  </section>
  <section class="athlete-home-card athlete-training-card"><div class="row"><div><div class="eyebrow">TODAY’S SESSION</div><h2>Your next mission</h2></div></div><div id="athlete-home-training"><p>${previewMode?'Your coach-assigned workout will appear here.':'Loading assigned training…'}</p></div></section>
  <details class="athlete-home-more"><summary>More athlete tools</summary>
  ${!previewMode?familyHomeScreenPrompt():''}
  <section class="athlete-home-top">
    ${!previewMode ? `<article class="athlete-home-card athlete-update-card" id="athlete-home-updates"><div class="eyebrow">NEW FROM YOUR COACH</div><div class="athlete-update-feed">Loading updates…</div></article>` : ''}
    <article class="athlete-home-card athlete-next" id="athlete-home-next"><div class="eyebrow">NEXT GRIT SESSION</div><p>${previewMode?'Your upcoming session appears here after sign-in.':'Checking your schedule…'}</p></article>
    <article class="athlete-home-card athlete-profile-card"><div class="athlete-home-profile-photo"><img id="athlete-home-photo" alt="${escape(profile?.display_name||'Athlete')}" hidden><span id="athlete-home-photo-placeholder">GRIT</span></div>
      <div class="athlete-home-profile-copy"><div class="eyebrow">YOUR ATHLETE PROFILE</div><h2>${escape(profile?.display_name||'Your profile')}</h2>
      <p>${escape([profile?.sport,profile?.position].filter(Boolean).join(' · ')||'Your sport and position')}</p>
      ${profile?.grit_motto ? `<blockquote>${escape(profile.grit_motto)}</blockquote>` : ''}<a href="${routeFor('profile')}">View athlete profile →</a></div></article>
  </section>
  <nav class="athlete-home-shortcuts" aria-label="Your GRIT shortcuts"><a href="${routeFor('training')}">Homework &amp; training <span>→</span></a><a href="${routeFor('challenges')}">Challenges &amp; leaders <span>→</span></a></nav>
  ${athleteCuriosityMarkup(previewMode)}
  <section class="athlete-home-card athlete-progress-notes" id="athlete-home-progress-notes"><div class="eyebrow">YOUR GRIT HISTORY</div><h2>Progress notes</h2>
    <div id="athlete-home-progress-list">${previewMode?'Your dated coaching notes will appear here.':'Loading your notes…'}</div></section>
  <section class="athlete-home-card grit-level-card"><div class="eyebrow">GRIT SCORE · LAST 7 DAYS</div><h2>Show up hungry. Build discipline.</h2>
    <p class="grit-level-principle">Earned through showing up, staying engaged, giving your best and resetting quickly after any outcome. Your score also tracks your own progress on this month’s focus movement.</p>
    <div id="grit-level-summary">${previewMode?'Your weekly score and team leaderboard will appear here.':'Loading your score and team leaderboard…'}</div></section>
  <section class="athlete-home-links" aria-label="Athlete resources">
    <a class="athlete-home-card" href="${selfBuildLink}"><span class="eyebrow">COACH-LED PROGRAMMING</span><strong>Request a 4–12 week program <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('challenges')}"><span class="eyebrow">CHALLENGES &amp; LEADERS</span><strong>Set a standard. Chase the next step. <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('anatomy')}"><span class="eyebrow">PERFORMANCE ANATOMY</span><strong>Understand how you move <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('potential')}"><span class="eyebrow">PATHWAYS · TURN MOTIVATION INTO DISCIPLINE</span><strong>Choose your next direction <span>→</span></strong></a>
    <a class="athlete-home-card" href="#turf"><span class="eyebrow">SPEED · POWER · CHANGE OF DIRECTION</span><strong>Explore GRIT on Turf <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('library')}"><span class="eyebrow">EXERCISE VAULT</span><strong>Explore the movements <span>→</span></strong></a>
  </section></details>
  `;
}
function potentialView(previewMode=false) {
  const requestedGoal=location.hash.split('/')[previewMode?2:1];
  const goals = [
    { id:'speed',title:'Get faster', tag:'SPEED + ACCELERATION', intro:'Build a strong first step and project forward with control.', moves:[
      ['Wall-drive march','3 × 5 controlled drives per side','Practice a firm push into the ground and a stable trunk.','Glutes, hamstrings, calves, trunk'],
      ['Falling start','4 × 5 yards','Learn to angle forward and create force into the first steps.','Glutes, hamstrings, calves'],
      ['Short acceleration run','4 × 10 yards, full walk-back recovery','Apply that first-step position while building speed gradually.','Glutes, hamstrings, calves, trunk'] ]},
    { id:'strength',title:'Get stronger', tag:'FOUNDATIONAL STRENGTH', intro:'Build strength with controlled positions and a load chosen for you by your coach.', moves:[
      ['Goblet squat','3 × 6–8','Practice sitting between the hips while keeping the torso steady.','Quadriceps, glutes, trunk'],
      ['Split squat','3 × 6 each side','Develop single-leg strength and control through a comfortable range.','Quadriceps, glutes, hamstrings'],
      ['Push-up','3 × 5–10 quality reps','Build upper-body pushing strength while keeping a straight body line.','Chest, shoulders, triceps, trunk'] ]},
    { id:'quickness',title:'Get quicker + change direction', tag:'BRAKING + RE-ACCELERATION', intro:'Quick movement depends on controlling the stop as well as driving into the next direction.', moves:[
      ['Lateral shuffle to stick','3 × 3 each direction','Shuffle a few steps, then hold a balanced athletic position on the stop.','Glutes, quadriceps, calves, trunk'],
      ['Deceleration stick','4 × 5 yards','Build gradually, lower the hips, and stop under control in a stable stance.','Quadriceps, glutes, hamstrings, calves'],
      ['5–10–5 technique walk-through','3 controlled reps','Rehearse the turns and body positions before increasing speed.','Glutes, quadriceps, hamstrings, calves'] ]},
    { id:'hitting',title:'Hit harder', tag:'ROTATIONAL POWER', intro:'Create force from the ground through the hips and trunk, then transfer it with timing.', moves:[
      ['Medicine-ball rotational scoop toss','3 × 4 each side','Rotate through the hips and trunk and throw a light ball into a wall with coach supervision.','Glutes, obliques, hips, upper back'],
      ['Step-and-rotate band press','3 × 6 each side','Coordinate a small step and hip turn while pressing a light band across the body.','Glutes, obliques, shoulders'],
      ['Standing broad jump','3 × 3 controlled jumps','Jump forward and land softly in balance. Youth baseball hitting research found jump performance associated with batted-ball velocity, though that does not prove jumping drills cause harder hits.','Glutes, quadriceps, hamstrings, calves'] ]},
    { id:'throw-speed',title:'Throw faster', tag:'WHOLE-BODY POWER + ARM CARE', intro:'Throwing speed uses coordinated force from the legs and trunk as well as a healthy, prepared shoulder. Build it with your coach.', moves:[
      ['Step-behind light-ball throw','3 × 3 each side','With a coach, use a light medicine ball to practice transferring force from the floor through the trunk.','Glutes, hips, obliques, upper back'],
      ['Split-squat isometric hold','3 × 15 seconds each side','Hold a comfortable split stance with control to build lower-body stability.','Glutes, quadriceps, hamstrings'],
      ['Band external rotation','2 × 8 each side','Keep the elbow gently at your side and rotate the forearm outward through a pain-free range.','Rotator cuff, rear shoulder'] ]},
    { id:'throw-consistency',title:'Throw more consistently', tag:'BALANCE + REPEATABLE CONTROL', intro:'Build repeatable balance and direction with low-intensity work and feedback from your throwing coach.', moves:[
      ['Single-leg balance and hold','3 × 15 seconds each side','Stand tall on one leg and keep the hips level; use support if needed.','Glutes, foot and ankle stabilizers, trunk'],
      ['Step-and-throw to a close target','3 × 5 easy throws','At a comfortable distance, repeat a smooth step toward the target and finish balanced.','Glutes, trunk, shoulder stabilizers'],
      ['Band row with steady finish','3 × 8','Pull a light band toward the ribs and pause without shrugging.','Upper back, rear shoulder, arms'] ]}
  ];
  const activeAthlete=profiles.find(item=>item.id===selected)||coached().find(item=>item.id===selected);
  const athleteSport=/baseball/i.test(activeAthlete?.sport||'')?'baseball':'softball';
  const anatomyMovementByGoal={speed:['speed','acceleration'],strength:[athleteSport,'fielding'],quickness:['speed','cutting'],hitting:[athleteSport,'hitting'],'throw-speed':[athleteSport,'pitching'],'throw-consistency':[athleteSport,'pitching']};
  const relatedMuscleId=text=>{
    const value=String(text||'').toLowerCase();
    if(/hamstring/.test(value))return 'hamstrings'; if(/glute|hip/.test(value))return 'glutes';
    if(/quadricep|quad/.test(value))return 'quads'; if(/calf|calves|ankle/.test(value))return 'calves';
    if(/rotator cuff/.test(value))return 'cuff'; if(/shoulder|triceps/.test(value))return 'delts';
    if(/chest|pectoral/.test(value))return 'chest'; if(/forearm|grip/.test(value))return 'forearms';
    if(/upper back|lat/.test(value))return 'lats'; if(/oblique|trunk|core/.test(value))return 'core';
    return 'glutes';
  };
  const relatedAnatomyHref=(goal,move)=>{
    const [sport,movement]=anatomyMovementByGoal[goal.id]||[athleteSport,'fielding'];
    return `${previewMode?'#athlete-preview/anatomy':'#anatomy'}/${sport}/${movement}/${relatedMuscleId(move[3])}`;
  };
  return `<section class="potential-page">
    <header class="potential-hero"><div class="eyebrow">PATHWAYS · MOTIVATION INTO DISCIPLINE</div><h1>Choose your next direction.</h1>
      <p>Curiosity can get you started. Discipline carries you forward. Explore a research-informed starting pathway, then work with your GRIT coach to shape it for your sport, season, and body. These ideas are not a checklist to complete all at once.</p>
      <div class="potential-tags"><span>Get faster</span><span>Get stronger</span><span>Move quicker</span><span>Hit harder</span><span>Throw faster</span><span>Build consistency</span></div>
    </header>
    <div class="potential-goals">${goals.map((goal,index)=>`<details class="potential-goal" id="pathway-${goal.id}" ${goal.id===(requestedGoal||'speed')?'open':''}>
      <summary><span class="potential-index">0${index+1}</span><span><span class="eyebrow">${goal.tag}</span><strong>${goal.title}</strong></span><span class="potential-toggle" aria-hidden="true">+</span></summary>
      <div class="potential-goal-body"><p>${goal.intro}</p><div class="potential-movements">${goal.moves.map(move=>`<article class="potential-movement"><div class="eyebrow">${move[0]}</div><h3>${move[1]}</h3><p>${move[2]}</p><p class="potential-muscles"><strong>Focus:</strong> ${move[3]}</p><a href="${relatedAnatomyHref(goal,move)}">Explore ${escape(move[3].split(',')[0])} in ${escape(goal.title.toLowerCase())} →</a></article>`).join('')}</div>
      </div></details>`).join('')}</div>
    <a class="pathway-speed-sessions" href="${previewMode?'#athlete-preview/library/sessions':'#library/sessions'}"><span class="eyebrow">READY FOR A FULL SESSION?</span><strong>1-hour plyometric + speed sessions</strong><span>Open three structured sessions in the Exercise Vault <b aria-hidden="true">→</b></span></a>
    <section class="potential-coach-callout"><div class="eyebrow">MAKE IT YOUR PLAN</div><h2>Two focused weeks can build momentum.</h2>
      <p>Consistent, intentional practice can help you find a rhythm and notice early progress. Every athlete develops at a different pace, so choose the right starting point and progression with your coach.</p>
      <p class="potential-framework">GRIT gives you a framework. Your choices and consistent effort carry that work into the rest of your week.</p>
      <div class="actions"><a class="button" href="${previewMode?'#athlete-preview/training':'#program'}">GRIT Training with your coach →</a><a class="button secondary" href="${previewMode?'#athlete-preview/library':'#library'}">Explore the exercise vault</a></div>
    </section>
    <p class="potential-safety">Use age-appropriate technique and a coach-selected load. Stop if something hurts and tell your coach. Throwing work should follow your team or throwing coach’s workload guidance.</p>
    <details class="potential-sources"><summary>Research and coaching notes</summary><div><p>These are research-informed starting ideas, not individualized prescriptions. Studies report benefits from supervised, developmentally appropriate resistance training and from structured sprint, strength, and plyometric programs for specific athletic qualities. The studies below cover particular populations and do not guarantee an individual result.</p>
      <ul>
        <li><a href="https://doi.org/10.1136/bjsports-2013-092952" target="_blank" rel="noopener">Lloyd et al., 2014 · International consensus on youth resistance training</a></li>
        <li><a href="https://doi.org/10.1007/s40279-023-01944-8" target="_blank" rel="noopener">Oliver et al., 2024 · Strength and plyometric training in highly trained male youth soccer players</a></li>
        <li><a href="https://doi.org/10.1186/s13102-026-02041-9" target="_blank" rel="noopener">Wang et al., 2026 · Youth soccer training modalities for acceleration, sprinting, and change of direction</a> · Findings were provisional, with low or very low certainty for several outcomes.</li>
        <li><a href="https://doi.org/10.1519/JSC.0000000000004970" target="_blank" rel="noopener">Bordelon et al., 2025 · Field tests related to youth baseball hitting performance</a> · This study found associations, including with standing broad jump and hip strength; it does not prove those tests or exercises cause harder hitting.</li>
        <li><a href="https://doi.org/10.1177/0363546518760573" target="_blank" rel="noopener">Norton et al., 2019 · Shoulder and elbow injury risk factors in adolescent baseball</a> · The review identified arm fatigue and throwing workload among factors that need attention.</li>
        <li><a href="https://doi.org/10.1177/2325967118825469" target="_blank" rel="noopener">Caldwell et al., 2019 · Systematic review of weighted-ball velocity programs</a> · Evidence quality was very poor and injury risk could not be determined, so weighted-ball training is not listed as a self-directed drill.</li>
      </ul></div></details>
  </section>`;
}
function guestHome() {
  const memberDestination=isAthlete()?'#dashboard':isFamily()?'#dashboard':isCoach()?'#home':'#portal';
  const memberLabel=isAthlete()?'Open my athlete home':isFamily()?'Open family home':isCoach()?'Coach home':'Athlete & family sign in';
  return `<section class="grit-guest-page">
    <section class="performance-hero grit-guest-hero">
      <h1 class="hero-brand-lockup"><span class="hero-brand-article">THE</span><span class="grit-wordmark">GRIT<span>.</span></span><span class="hero-brand-parent">A PIVOT PROJECT</span></h1>
      <p class="guest-definition"><strong>Goal-driven Rapid Individualized Training.</strong> A coach-led framework for athletes to develop through purposeful training and consistent action.</p>
      <div class="actions"><button type="button" data-guest-scroll="grit-formats">Explore the GRIT formats</button><button class="secondary" type="button" data-guest-scroll="is-grit-for-me">Is GRIT a fit?</button><a class="button athlete-guest-login" href="${memberDestination}">${memberLabel}</a></div>
      ${!user?'<p class="guest-access-note">Athletes and families: use your coach’s private access link to set up or enter your PIN. Coach sign-in is for GRIT staff.</p>':''}
    </section>
    ${user&&!isCoach()?familyHomeScreenPrompt():''}
    <section class="guest-goal-start" aria-labelledby="guest-goals-title"><div class="eyebrow">I WANT TO BE…</div><h2 id="guest-goals-title" class="sr-only">Choose what you want to become</h2>
      <div class="guest-goal-grid"><a href="#potential/speed">FASTER<span>↗</span></a><a href="#potential/strength">STRONGER<span>↗</span></a><a href="#potential/quickness">QUICKER<span>↗</span></a><a href="#potential/throw-speed">PITCH HARDER<span>↗</span></a><a href="#potential/throw-consistency">MORE CONSISTENT<span>↗</span></a></div>
    </section>
    <section class="grit-guest-section panel potential-guest-link"><div class="eyebrow">YOUR NEXT STEP</div><h2>Train to become the person who can achieve your goals.</h2><p>Choose a direction, learn what supports it, and work with a GRIT coach to shape a plan for your sport.</p><a class="button" href="#potential">Explore goal-based training →</a></section>
    <section class="grit-guest-section panel" id="what-is-grit"><div class="eyebrow">WHAT IS THE GRIT?</div><h2>A training framework with a mindset core.</h2>
      <p>The program has a physical exterior, but the heart of GRIT is mindset. It gives athletes a framework to build discipline, develop resilience and elasticity, and pursue their highest potential in sport and in the way they show up for family and community.</p>
      <p>GRIT is also about the third, fourth, and fifth dimensions of staying ahead: not only operating within action, but more so reaction.</p>
    </section>
    <section class="grit-guest-section" id="grit-formats"><div class="eyebrow">FOUR WAYS TO TRAIN</div><h2>Find the GRIT format that fits.</h2><div class="grit-format-grid">
      <article class="grit-format-card"><span>01</span><h3>GRIT One-on-One · OG</h3><p>The original, highly individualized format. Training is tailored to one athlete’s goals, sport, position, and development needs.</p></article>
      <article class="grit-format-card"><span>02</span><h3>GRIT on Turf</h3><p>Specialized speed, velocity, acceleration, and acute change-of-direction training.</p><a href="#turf">Explore GRIT on Turf →</a></article>
      <article class="grit-format-card"><span>03</span><h3>GRIT Duo</h3><p>Two or more athletes train together, learn from each other, and draw on one another’s strengths and weaknesses.</p></article>
      <article class="grit-format-card"><span>04</span><h3>GRIT Team</h3><p>A team-based format that brings the GRIT framework to a whole team.</p></article>
    </div></section>
    <section class="grit-guest-section panel grit-parent-section"><div class="eyebrow">FOR GRIT FAMILIES</div><h2>Parents, make room for your own growth, too.</h2>
      <p>Are you making time to move, train, rest, and care for your own mindset? Supporting an athlete can take a lot of energy. Your own well-being matters on its own, and your athlete also sees the discipline and care you practice for yourself.</p>
      <p>The GRIT framework begins with each person’s consistent effort and action. That includes parents and caregivers: choose a small, sustainable way to invest in your physical and mental health this week.</p>
    </section>
    <section class="grit-guest-section panel" id="is-grit-for-me"><div class="eyebrow">IS GRIT A FIT?</div><h2>Could GRIT benefit me or my athlete?</h2>
      <p>GRIT may be a fit for an athlete who wants individualized or group training, is ready to work consistently, and wants to build both sport performance and the mindset to meet challenges with discipline and resilience.</p>
      <p>Each athlete’s needs are different. A GRIT coach can help families understand which format and training focus make sense for their athlete.</p>
      <p class="guest-access-note">To learn about training or request access, contact your GRIT coach directly.</p>
    </section>
  </section>`;
}
function turfPage() {
  if(location.hash.split('/')[1]==='assessment')return turfAssessmentPage();
  const trainingLink=isCoach()?'#program':isAthlete()?'#program':isFamily()?'#portal':'#portal';
  return `<div class="turf-page">
    <header class="turf-hero">
      <div class="turf-identity"><div><span class="eyebrow">A GRIT TRAINING FORMAT</span><div class="turf-logotype" aria-label="GTURF"><span class="turf-logo-g">G</span><span class="turf-logo-turf">TURF</span></div><h1>GRIT on Turf</h1><small>A PIVOT PROJECT</small></div></div>
      ${isCoach()?`<div class="actions turf-assessment-actions"><a class="button" href="#assessment">Guest Assessment →</a><a class="button secondary" href="#turf/assessment">Roster Assessment →</a></div><p class="field-help turf-assessment-help">Score a guest and build a program without a Blueprint, or assess an athlete on your roster.</p>`:''}
      <p class="turf-tagline">Mastering The Art of Changing Direction</p><p>Speed, acceleration, power and change of direction—built around intentional movement and the work you do with your coach.</p>
      <div class="actions"><a class="button" href="#turf/sessions">Explore the sessions ↓</a><a class="button secondary" href="${trainingLink}">${isCoach()?'Build training':'Open your training'} →</a></div>
    </header>
    <section class="turf-blueprint panel"><span class="eyebrow">YOUR GRIT BLUEPRINT</span><h2>Bring your Blueprint to the turf.</h2><p>Your coach can use your goals, readiness and training history to choose how these sessions fit your plan. These are starting templates, not assigned workouts.</p><a href="${isAthlete()?'#dashboard':isCoach()?'#athlete-preview/home':'#portal'}">${isAthlete()?'Return to your Blueprint':isCoach()?'View athlete home':'Athlete & family sign in'} →</a></section>
    <section class="turf-intro"><span class="eyebrow">TRAIN WITH INTENTION</span><h2>Move with purpose.</h2><p>Build acceleration, speed and body control with planned work and enough recovery to keep movement sharp. Your coach adjusts the session to your sport, experience and readiness.</p>
      <div class="turf-focus-grid"><article><b>01</b><h3>Acceleration</h3><p>Own the first steps and build force in the direction you want to go.</p></article><article><b>02</b><h3>Power</h3><p>Practice takeoff and controlled landings with quality repetitions.</p></article><article><b>03</b><h3>Change of direction</h3><p>Learn to slow down, balance and turn with control.</p></article></div>
    </section>
    <section class="turf-sessions" id="turf-sessions"><span class="eyebrow">GRIT PERFORMANCE SESSIONS</span><h2>Three ways to train.</h2><p>General 60-minute templates. Adjust volume to training age, readiness, surface and movement quality.</p>
      ${speedSessions.map((session,index)=>`<article class="turf-session"><div class="turf-session-heading"><span>0${index+1}</span><div><h3>${escape(session.title)}</h3><p>${escape(session.focus)}</p></div></div><ol>${session.phases.map(([time,title,description])=>`<li><time>${escape(time)}</time><div><strong>${escape(title)}</strong><p>${escape(description)}</p>${badgeMarkup(title+' '+description)}</div></li>`).join('')}</ol>${isAthlete()&&profiles.length?`<button type="button" data-turf-session="${index}">Complete this Turf session</button>`:''}</article>`).join('')}
    </section>
    <section class="turf-guide panel"><span class="eyebrow">MOVE WITH CONTROL</span><h2>Change-of-direction guide</h2><div class="turf-guide-grid">${changeOfDirectionGuide.map(([title,description])=>`<article><h3>${escape(title)}</h3><p>${escape(description)}</p></article>`).join('')}</div></section>
    <section class="turf-finish"><span class="eyebrow">MAKE IT YOURS</span><h2>Take the next step with your coach.</h2><p>Use qualified supervision and a clear training area. Rest between explosive efforts. Stop or regress when speed, landing control or comfort changes.</p><div class="actions"><a class="button" href="${trainingLink}">${isCoach()?'Build a workout':'Go to training'} →</a><a class="button secondary" href="#library">Explore the exercise vault</a></div></section>
  </div>`;
}
function bindTurf() {
 if(location.hash.split('/')[1]==='assessment'){bindTurfAssessment();return;}
 document.querySelectorAll('[data-turf-session]').forEach(button=>button.addEventListener('click',()=>{
  const index=Number(button.dataset.turfSession),session=speedSessions[index],profile=profiles[0];if(!session||!isAthlete()||!profile)return;
  const dialog=document.createElement('dialog');dialog.className='blueprint-today-dialog';dialog.setAttribute('aria-labelledby','turf-completion-title');
  dialog.innerHTML=`<section><div class="row"><h2 id="turf-completion-title">${escape(session.title)}</h2><button type="button" class="secondary" data-turf-close>Close</button></div><p>Check each phase after you complete it. Turf extra sessions earn up to 50 XP per facility day.</p><div class="blueprint-today-list">${session.phases.map(([time,title],i)=>`<label><input type="checkbox" data-turf-phase="${i}"><span><strong>${escape(title)}</strong><small>${escape(time)}</small></span></label>`).join('')}</div><button type="button" data-turf-finish disabled>Record Turf session</button><p data-turf-status role="status"></p></section>`;
  document.body.append(dialog);const boxes=[...dialog.querySelectorAll('[data-turf-phase]')],finish=dialog.querySelector('[data-turf-finish]');boxes.forEach(box=>box.addEventListener('change',()=>{finish.disabled=!boxes.every(x=>x.checked)}));dialog.querySelector('[data-turf-close]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  finish.addEventListener('click',async()=>{finish.disabled=true;try{const r=await get(db.rpc('grit_complete_turf',{target:profile.id,session_number:index+1,checks:boxes.map(x=>x.checked)}));dialog.querySelector('[data-turf-status]').textContent=r.bonus_xp?`Turf session recorded · +${r.bonus_xp} XP!`:'Today’s Turf credit has already been recorded.';}catch(e){dialog.querySelector('[data-turf-status]').textContent=explain(e);finish.disabled=false;}});
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 }));
}
let disposeTurfAssessment=null;
function turfAssessmentPage(){
 if(!isCoach())return `<section class="panel"><h1>GRIT on Turf Assessment</h1><p>Coach sign-in is required to run an assessment.</p><a href="#turf">Back to GRIT on Turf</a></section>`;
 return `<section class="turf-assessment-shell"><a href="#turf">← GRIT on Turf</a><div class="turf-assessment-athlete"><label>Athlete<select id="turf-assessment-athlete"><option value="">Select an athlete</option>${coached().map(a=>`<option value="${escape(a.id)}">${escape(a.display_name)}</option>`).join('')}</select></label><label>Age at assessment<input id="turf-assessment-age" type="number" inputmode="numeric" min="1" max="120" placeholder="Age"></label><span id="turf-assessment-rank"></span><button type="button" class="secondary" id="turf-assessment-add">+ Quick Add Athlete</button></div><p class="field-help">Coach review: saved drafts and video are private until you approve the assessment.</p><div id="turf-assessment-root"><p>Select an athlete to begin.</p></div><dialog id="turf-add-dialog"><form id="turf-add-form"><h2>Quick Add Athlete</h2><label>Name<input name="name" maxlength="120" required></label><label>Age<input name="age" type="number" min="1" max="120" required></label><label>Primary sport<input name="sport" maxlength="100" required></label><div class="actions"><button type="submit">Add athlete</button><button type="button" class="secondary" data-turf-add-close>Cancel</button></div><p role="status" data-add-status></p></form></dialog></section>`;
}
function bindTurfAssessment(){
 if(!isCoach())return;const picker=$('turf-assessment-athlete'),age=$('turf-assessment-age'),root=$('turf-assessment-root'),rank=$('turf-assessment-rank'),dialog=$('turf-add-dialog'),quick=$('turf-add-form');let generation=0,cleanup=null;
 const load=async()=>{const id=picker.value,inputAge=age.value,version=++generation;cleanup?.();cleanup=null;root.textContent=id?'Loading assessment draft…':'Select an athlete to begin.';rank.textContent='';if(!id)return;try{const [draft,xp]=await Promise.all([get(db.from('turf_assessments').select('*').eq('athlete_id',id).eq('coach_id',user.id).eq('status','draft').order('updated_at',{ascending:false}).limit(1).maybeSingle()),get(db.from('athlete_xp').select('total').eq('athlete_id',id).maybeSingle())]);if(version!==generation||!root.isConnected)return;const level=rankForXP(xp?.total||0);rank.textContent=`LVL ${level.level} · ${level.name} · ${level.xp} XP`;age.value=draft?.age_at_assessment||inputAge||'';const tests=Object.assign({},...[1,2,3,4,5,6,7].map(n=>draft?.[['test_1_shuttle_json','test_2_bound_json','test_3_hop_json','test_4_reactive_json','test_5_burst_json','test_6_hip_json','test_7_ladder_json'][n-1]]||{}));const store=createAssessmentStore({db,athleteId:id,coachId:user.id,age:age.value||null,existing:draft});root.innerHTML=assessmentMarkup();cleanup=bindAssessment(root,{initial:draft?{tests,rubric:draft.rubric_json,overview:draft.diagnostic_overview_text,clips:draft.test_videos_json}:null,onSave:store.save,onVideo:store.video,exerciseChoices:exercises.filter(e=>!e.reviewRequired).map(e=>e.name),onPublish:async(payload,plan)=>{const id=await store.save(payload);return await get(db.rpc('grit_publish_turf_assessment',{target:id,plan}));},onViewVideo:async path=>{const result=await get(db.storage.from('grit-turf-assessment-video').createSignedUrl(path,300));const player=document.createElement('dialog');player.className='turf-clip-dialog';player.innerHTML='<button type="button" class="secondary">Close</button><video controls playsinline></video>';player.querySelector('video').src=result.signedUrl;player.querySelector('button').addEventListener('click',()=>player.close());player.addEventListener('close',()=>{player.querySelector('video').src='';player.remove()},{once:true});document.body.append(player);player.showModal();},onGeneratePlan:(priorities,options)=>suggestCorrectivePlan(priorities,exercises,options)});age.disabled=!!draft;}catch(e){if(root.isConnected&&version===generation)root.textContent='Assessment unavailable: '+explain(e)}};
 picker.addEventListener('change',()=>{age.disabled=false;age.value='';void load()});age.addEventListener('change',()=>{if(picker.value&&!age.disabled)void load()});$('turf-assessment-add').addEventListener('click',()=>{quick.reset();dialog.showModal()});dialog.querySelector('[data-turf-add-close]').addEventListener('click',()=>dialog.close());quick.addEventListener('submit',async event=>{event.preventDefault();const f=quick.elements,status=quick.querySelector('[data-add-status]'),name=f.name.value.trim(),sport=f.sport.value.trim(),years=Number(f.age.value);if(!name||!sport||!Number.isInteger(years)||years<1||years>120){status.textContent='Enter a name, age and sport.';return}try{const profile=await get(db.from('grit_athletes').insert({display_name:name,sport,coach_id:user.id}).select('*').single());profiles.push(profile);picker.add(new Option(profile.display_name,profile.id));picker.value=profile.id;dialog.close();age.value=years;await load();age.value=years;}catch(e){status.textContent=explain(e)}});disposeTurfAssessment=()=>{generation++;cleanup?.();};
}
function guestAssessmentPage(){
 if(!isCoach())return `<section class="panel"><h1>Guest Assessment</h1><p>Coach sign-in is required.</p><a href="#home">Back to coach home</a></section>`;
 return `<section class="turf-assessment-shell guest-assessment-shell"><a href="#home">← Coach home</a><h1>Standalone Guest Assessment</h1><p class="field-help">No roster profile or Blueprint is required. Results and video stay in this session; print or download the program before leaving.</p><form id="guest-assessment-start" class="guest-assessment-start"><label>Guest name<input name="guestName" maxlength="120" required></label><label>Age<input name="guestAge" type="number" min="1" max="120" inputmode="numeric" required></label><label>Primary sport<input name="guestSport" maxlength="100" required></label><button type="submit">Start assessment →</button><p data-start-status role="status"></p></form><div id="guest-assessment-identity" hidden></div><div id="guest-assessment-root"></div></section>`;
}
function bindGuestAssessment(){
 if(!isCoach())return;const start=$('guest-assessment-start'),identity=$('guest-assessment-identity'),root=$('guest-assessment-root'),urls=new Set();let cleanup=null;
 const removeUrls=()=>{for(const url of urls)URL.revokeObjectURL(url);urls.clear()};
 start.addEventListener('submit',event=>{event.preventDefault();const fields=start.elements,guest={name:fields.guestName.value.trim(),age:Number(fields.guestAge.value),sport:fields.guestSport.value.trim()},status=start.querySelector('[data-start-status]');if(!guest.name||!guest.sport||!Number.isInteger(guest.age)||guest.age<1||guest.age>120){status.textContent='Enter a name, age and primary sport.';return;}cleanup?.();removeUrls();start.closest('.guest-assessment-shell').classList.add('guest-assessment-active');start.hidden=true;identity.hidden=false;identity.innerHTML=`<strong>${escape(guest.name)}</strong> · ${escape(guest.age)} · ${escape(guest.sport)} <button type="button" class="secondary" data-new-guest>New guest</button>`;root.innerHTML=assessmentMarkup({guest:true});
 cleanup=bindAssessment(root,{temporaryVideo:true,exerciseChoices:exercises.filter(e=>!e.reviewRequired).map(e=>e.name),onVideo:async(_test,blob)=>{if(blob.size>52428800)throw new Error('Keep clips under 50 MB.');const url=URL.createObjectURL(blob);urls.add(url);return url},onViewVideo:async url=>{if(!urls.has(url))throw new Error('This temporary clip is no longer available.');const player=document.createElement('dialog');player.className='turf-clip-dialog';player.innerHTML='<button type="button" class="secondary">Close</button><video controls playsinline></video>';player.querySelector('video').src=url;player.querySelector('button').addEventListener('click',()=>player.close());player.addEventListener('close',()=>{player.querySelector('video').src='';player.remove()},{once:true});document.body.append(player);player.showModal()},onGeneratePlan:(priorities,options)=>suggestCorrectivePlan(priorities,exercises,options),onGuestExport:(payload,plan,mode)=>{if(mode==='download'){const html=guestReportDocument(guest,payload,plan),url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='grit-guest-program.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return;}const report=document.createElement('div');report.id='guest-assessment-report';report.innerHTML=guestReportMarkup(guest,payload,plan);document.body.append(report);document.body.classList.add('guest-assessment-print');document.documentElement.classList.add('guest-assessment-print');window.addEventListener('afterprint',()=>{document.body.classList.remove('guest-assessment-print');document.documentElement.classList.remove('guest-assessment-print');report.remove()},{once:true});window.print();}});
 identity.querySelector('[data-new-guest]').addEventListener('click',()=>{cleanup?.();cleanup=null;removeUrls();root.replaceChildren();identity.hidden=true;start.hidden=false;start.closest('.guest-assessment-shell').classList.remove('guest-assessment-active');start.reset()});});disposeTurfAssessment=()=>{cleanup?.();removeUrls()};
}
function familyHome() {
  const linked=profiles;
  return `<section class="family-home-page">
    <section class="athlete-home-hero family-home-hero">
      <div class="eyebrow">FAMILY HOME</div>
      <h1 class="hero-brand-lockup athlete-brand-lockup"><span class="hero-brand-article">THE</span><span class="grit-wordmark">GRIT<span>.</span></span><span class="hero-brand-parent">A PIVOT PROJECT</span></h1>
      <h2 class="athlete-home-name">Train to become the person who can achieve your goals.</h2>
      <p>Coach updates, your athlete’s next GRIT session, and training in one place.</p><button type="button" class="secondary" id="family-blueprint-guide">? Blueprint Guide</button>
      <div class="actions"><a class="button" href="#portal">Open family portal</a><a class="button secondary" href="#about">Explore GRIT</a></div>
      <figure class="athlete-home-quote"><blockquote>${escape(featuredQuote.quote)}</blockquote><figcaption>— ${escape(featuredQuote.by)}</figcaption></figure>
    </section>
    ${familyHomeScreenPrompt()}
    ${familyNotificationsMarkup()}
    <section class="family-athlete-list" aria-labelledby="family-athletes-title"><div class="feature-heading"><div class="eyebrow">YOUR LINKED ATHLETES</div><h2 id="family-athletes-title">Athlete home</h2><p>Choose an athlete to open their profile and training.</p></div>
      ${linked.length ? linked.map(profile=>`<article class="athlete-home-card family-athlete-card"><div class="athlete-home-profile-photo"><img data-family-photo="${escape(profile.id)}" alt="${escape(profile.display_name)}" hidden><span>GRIT</span></div><div class="family-athlete-copy"><div class="eyebrow">ATHLETE PROFILE</div><h3>${escape(profile.display_name)}</h3><p>${escape([profile.sport,profile.position].filter(Boolean).join(' · ')||'GRIT athlete')}</p><div class="family-next-session" id="family-next-${escape(profile.id)}"><span class="eyebrow">NEXT GRIT SESSION</span><p>Checking the GRIT calendar…</p></div><div class="actions"><a class="button" href="#profile/${escape(profile.id)}">Open ${escape(profile.display_name)}’s profile</a><a class="button secondary" href="#profile/${escape(profile.id)}">Training &amp; progress</a></div></div></article>`).join('') : `<section class="athlete-home-card"><h3>No athlete profiles linked yet</h3><p>Open the family portal to connect an athlete profile.</p><a class="button" href="#portal">Go to family portal</a></section>`}
    </section>
    ${athleteCuriosityMarkup(false)}
    <a class="family-about-link" href="#about">What is The GRIT? Explore the four training formats →</a>
  </section>`;
}
function aboutPage() { return guestHome(); }
function home() {
  if (!user) return guestHome();
  if (isAthlete() && profiles.length) return athleteHomeMarkup(profiles[0]);
  if (!isCoach()) return guestHome();
  return `<section class="performance-hero">
    <h1 class="hero-brand-lockup"><span class="hero-brand-article">THE</span><span class="grit-wordmark">GRIT<span>.</span></span><span class="hero-brand-parent">A PIVOT PROJECT</span></h1>
    <figure class="hero-quote">
      <blockquote class="hero-motto">“To give anything less than your best is to sacrifice the gift.”</blockquote>
      <figcaption>Steve Prefontaine</figcaption>
    </figure>
    <div class="actions">${isCoach() ? '<a class="button" href="#assessment">Guest Assessment →</a><a class="button secondary" href="#session">Open session floor</a><a class="button secondary" href="./athlete-app-preview/builder/">Image workout builder →</a>' :
      user ? '<a class="button" href="#portal">GRIT Training →</a>' : '<button id="home-login">Sign in to GRIT</button>'}</div>
  </section>
  ${familyHomeScreenPrompt()}
  ${circuitMarkup()}
  ${isCoach() ? `<details class="coach-home-disclosure coach-today-disclosure"><summary><span><span class="eyebrow">COACH OVERVIEW</span><strong>Today’s GRIT sessions</strong></span><span id="today-session-count" class="disclosure-hint">Loading today’s schedule…</span></summary>
      <div class="coach-disclosure-body"><div class="actions"><a class="button secondary" href="#athlete-preview">Preview athlete home</a><a class="button secondary" href="#session">Open session floor</a></div>
        <ul id="today-sessions" class="list today-session-list" aria-live="polite"><li>Loading today’s sessions…</li></ul></div>
    </details>
    <details class="coach-home-disclosure coach-week"><summary><span><span class="eyebrow">LOOK AHEAD</span><strong>GRIT this week</strong></span><span id="week-session-count" class="disclosure-hint">Loading schedule…</span></summary>
      <div id="week-sessions" class="week-session-days coach-disclosure-body" aria-live="polite"><p>Loading this week’s sessions…</p></div>
    </details>
    <details class="coach-home-disclosure coach-program-requests"><summary><span><span class="eyebrow">COACH WORKFLOW</span><strong>Training requests</strong></span><span class="disclosure-hint">Review</span></summary><div id="coach-program-request-list" class="coach-disclosure-body">Loading requests…</div></details>
    <details class="coach-home-disclosure coach-tool-links"><summary><span><span class="eyebrow">QUICK ACCESS</span><strong>Coach tools</strong></span><span class="disclosure-hint">Roster · training · anatomy</span></summary><div class="landing-links coach-disclosure-body">` : '<div class="landing-links">'}
    <a class="panel landing-card" href="#program"><span class="eyebrow">GRIT TRAINING</span><h2>Your week in GRIT</h2><span>Open your training plan →</span></a>
    <a class="panel landing-card" href="${isCoach() ? '#roster' : '#portal'}"><span class="eyebrow">ATHLETE PROFILES</span>
      <h2>${isCoach() ? 'Manage your roster' : 'Training and progress'}</h2><span>${isCoach() ? 'Open athlete roster' : 'Open family portal'} →</span></a>
    <a class="panel landing-card" href="#anatomy"><span class="eyebrow">GRIT ANATOMY</span><h2>Know what powers it</h2><span>Open movement guides →</span></a>
  </div>${isCoach()?'</details>':''}
  ${coachNotificationsMarkup()}`;
}
function dashboard() {
  if(isAthlete()) return athleteHomeMarkup(profiles[0]);
  if(isFamily()) return familyHome();
  return home();
}
function athletePreview() {
  if (!isCoach()) return guestHome();
  if (!coached().some(item=>item.id===selected)) selected=coached()[0]?.id||'';
  const profile=coached().find(item=>item.id===selected);
  const requestedSection=location.hash.split('/')[1]||'home';
  const section=requestedSection==='progress'?'profile':['home','profile','training','challenges','anatomy','potential','library'].includes(requestedSection)?requestedSection:'home';
  let content='';
  if(!profile) content='<section class="panel"><h2>No athlete profiles yet</h2><p>Add an athlete to your roster to preview the athlete app.</p></section>';
  else if(section==='home') content=athleteHomeMarkup(profile,true,false);
  else if(section==='profile') content=athleteProfile(true);
  else if(section==='training') content=athleteTraining(true);
  else if(section==='challenges') content=challengesView(true);
  else if(section==='anatomy') content=anatomyView(true);
  else if(section==='potential') content=potentialView(true);
  else content=library(true);
  return `<section class="athlete-preview-shell"><div class="athlete-preview-controls">
    <label class="athlete-preview-select">Preview athlete<select id="athlete-preview-profile">${coached().map(item=>`<option value="${escape(item.id)}" ${item.id===profile?.id?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label></div>
    <div class="athlete-preview-content">${content}</div><a class="athlete-preview-exit" href="#home">Return to coach home →</a></section>`;
}
const PERSONAL_BESTS = [
  ['pitch_velocity','Pitch velocity','mph'],['broad_jump','Broad jump','in'],['bat_swing_speed','Bat swing speed','mph'],
  ['hitter_velocity','Hitter velocity','mph'],['home_to_first','Home to first','s'],['home_to_home','Home to home','s'],
  ['shuttle_5_10_5','5-10-5 shuttle','s'],['dash_20_yard','20-yard dash','s'],['dash_40_yard','40-yard dash','s'],['vertical_jump','Vertical jump','in'],
];
const profileDetailsQuestionsForBinding=['grit_motto','walk_up_song','favorite_movie','favorite_artist','funniest_recent_moment','funniest_grit_athlete','grit_instructor_to_watch'];
function athleteProfile(readOnlyPreview=false) {
  const profile=profiles.find(item=>item.id===selected);
  if (!profile) return heading('Athlete profile','No linked athlete profile is available for this account.') + '<section class="panel">Return to the Family Portal to check linked profiles.</section>';
  const editable=!readOnlyPreview&&(isCoach()||isAthlete());
  const coachOnlySections=isCoach()&&!readOnlyPreview;
  const profilePicker=isFamily()&&profiles.length>1?`<label class="profile-athlete-picker">Athlete<select id="profile-athlete-select">${profiles.map(item=>`<option value="${escape(item.id)}" ${item.id===profile.id?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label>`:'';
  const trainingHref=readOnlyPreview?'#athlete-preview/training':isCoach()?'#program':isFamily()?'#portal':'#program';
  const homeworkHref=readOnlyPreview||isCoach()?'#athlete-preview/training/homework':isFamily()?'#portal/homework':'#program/homework';
  const bestCards=PERSONAL_BESTS.map(([key,label,unit])=>`<label class="personal-best-card"><span>${label}</span>${badgeMarkup(label)}<span class="personal-best-entry"><input name="value_${key}" type="number" min="0.01" step="0.01" inputmode="decimal" aria-label="${label} value" ${editable?'':'disabled'}><b>${unit}</b></span><span class="personal-best-date-label">Date achieved</span><input name="date_${key}" type="date" aria-label="${label} date achieved" ${editable?'':'disabled'}></label>`).join('');
  const gritFocus=profile.development_focus||profile.goals||'';
  const gritStrength=profile.strengths||'';
  const profileDetailsQuestions=[
    ['grit_motto','Athlete motto','180','A short reminder you tell yourself'],
    ['walk_up_song','Walk-up song','140','What plays when you step up?'],
    ['favorite_movie','Favorite movie','120',''],
    ['favorite_artist','Favorite artist','120',''],
    ['funniest_recent_moment','Funniest recent moment','280',''],
    ['funniest_grit_athlete','Funniest K-Built athlete','100',''],
    ['grit_instructor_to_watch','K-Built instructor you fear most','100','']
  ];
  const personalityFields=profileDetailsQuestions.map(([key,label,max,placeholder])=>`<label class="profile-fun-field">${label}<input name="${key}" maxlength="${max}" ${placeholder?`placeholder="${placeholder}"`:''} ${editable?'':'disabled'}></label>`).join('');
  const photoSection=(isAthlete()||readOnlyPreview)?`<form id="athlete-profile-photo-form" class="athlete-photo-control"><input id="athlete-profile-photo-input" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" ${readOnlyPreview?'disabled hidden':'hidden'}><button type="button" id="athlete-profile-photo-pick" ${readOnlyPreview?'disabled':''}>Upload photo</button><span id="athlete-profile-photo-status" class="sr-only" role="status">${readOnlyPreview?'Athletes can update their photo from their profile.':'JPG, PNG, WebP, or HEIC · Max 5 MB.'}</span></form>`:'';
  const gritScore=(isAthlete()||isFamily())&&!readOnlyPreview?`<div class="profile-grit-score-wrap"><div class="eyebrow">YOUR GRIT SCORE</div><div id="profile-grit-score" class="profile-grit-score" aria-live="polite">—</div></div>`:readOnlyPreview?`<div class="profile-grit-score-wrap profile-grit-score-private"><div class="eyebrow">YOUR GRIT SCORE</div><div class="profile-grit-score">PRIVATE</div></div>`:'';
  return `<section class="athlete-profile-page">
    <header class="athlete-profile-hero athlete-profile-view-hero">
      <div class="athlete-profile-photo-column"><div class="athlete-profile-large-photo"><img id="athlete-profile-photo" alt="${escape(profile.display_name)}" hidden><span id="athlete-profile-photo-placeholder">GRIT</span></div>${photoSection}</div>
      <div class="athlete-profile-identity"><div class="eyebrow">ATHLETE PROFILE</div>${profilePicker}<h1>${escape(profile.display_name)}</h1>
        <p class="athlete-profile-sport">${escape([profile.sport,profile.position].filter(Boolean).join(' · ')||'Sport and position')}</p>
        <div class="eyebrow profile-motto-label">ATHLETE MOTTO</div><blockquote id="athlete-profile-motto">${escape(profile.grit_motto||'A personal reminder for the work ahead.')}</blockquote>${gritScore}
        ${isCoach()&&!readOnlyPreview?'<a class="button secondary" href="#roster">Edit athlete identity</a>':''}
      </div>
    </header>
    <section class="panel athlete-profile-section personal-best-section"><div class="row"><div><div class="eyebrow">PERSONAL RECORDS</div><h2>${escape(profile.display_name)}’s personal bests</h2></div></div>
      <form id="athlete-personal-bests-form" data-athlete="${escape(profile.id)}"><div class="athlete-best-grid">${bestCards}</div>
      ${editable?'<div class="actions profile-save-actions"><button type="submit">Save personal bests</button><p class="field-help" id="athlete-personal-bests-status" role="status">Leave fields blank until you have a result to record.</p></div>':'<p class="field-help">Personal records are shared with your coach and linked family.</p>'}</form>
    </section>
    <section class="panel athlete-profile-section profile-fun-section"><div class="eyebrow">A LITTLE MORE ABOUT ME</div>
      <form id="athlete-profile-fun-form" data-athlete="${escape(profile.id)}"><div class="profile-fun-grid">${personalityFields}</div>
      ${editable?'<div class="actions profile-save-actions"><button type="submit">Save my details</button><p class="field-help" id="athlete-profile-fun-status" role="status"></p></div>':'<p class="field-help">Personal profile details are shared with your coach and linked family.</p>'}</form>
    </section>
    <section class="profile-weekly-row">
      <article id="athlete-profile-next" class="panel next-session" aria-live="polite"><div class="eyebrow">NEXT GRIT SESSION</div><p>Loading calendar…</p></article>
      <article class="panel profile-weekly-reflection"><div class="eyebrow">GRIT SCORE · LAST 7 DAYS</div><h2>Track your own progress.</h2>
        <div id="profile-grit-leaderboard">${readOnlyPreview?'Weekly scores and the team leaderboard appear here.':'Loading weekly scores…'}</div>
      </article>
    </section>
    ${!readOnlyPreview ? `<section id="athlete-profile-updates" class="panel athlete-update-card"><div class="eyebrow">NEW FROM YOUR COACH</div><div class="athlete-update-feed">Loading updates…</div></section>` : ''}
    <section class="panel profile-training-shortcut"><div><div class="eyebrow">MY WEEK IN GRIT</div><strong>Pick up where you left off.</strong></div>
      <div class="profile-training-actions"><a class="button secondary" href="${homeworkHref}">Homework <span aria-hidden="true">→</span></a><a class="button" href="${trainingHref}">Training <span aria-hidden="true">→</span></a></div></section>
    ${coachOnlySections?`<details class="panel athlete-grit-focus profile-grit-focus-lower"><summary><span class="eyebrow">YOUR GRIT FOCUS</span><strong>Your next step, built through consistent effort.</strong></summary>
      <p class="athlete-grit-focus-intro">${gritFocus?`<strong>Developing:</strong> ${escape(gritFocus)}.`:'Your coach will add the focus you are building next.'} ${gritStrength?`<strong>Strength to build on:</strong> ${escape(gritStrength)}.`:''}</p>
      <p>Practice this focus in session and carry your assigned work into the week. <a href="${trainingHref}">Open my training →</a></p>
      ${isCoach()&&!readOnlyPreview?'<a class="button secondary" href="#roster">Update strengths and development focus</a>':''}
    </details>
    <section class="panel athlete-profile-section future-plans-section"><div class="eyebrow">LOOKING AHEAD</div><h2>Future plans</h2><p>What are you working toward? Add a school, team, or other goal you want to keep in view.</p>
      <form id="athlete-future-plans-form" data-athlete="${escape(profile.id)}"><label class="future-plans-field">My future plans<textarea name="future_plans" maxlength="1000" placeholder="I want to play college at…" ${editable?'':'disabled'}></textarea></label>
      ${editable?'<button type="submit">Save future plans</button><p class="field-help" id="athlete-future-plans-status" role="status"></p>':''}</form>
    </section>`:''}
    <a class="button secondary" href="${readOnlyPreview?'#athlete-preview/home':isCoach()?'#roster':isAthlete()?'#home':'#portal'}">${readOnlyPreview?'Back to athlete home':isCoach()?'Back to athlete roster':isAthlete()?'Back to athlete home':'Back to Family Portal'}</a>
  </section>`;
}
async function bindAthleteProfile(readOnlyPreview=false) {
  const profile=profiles.find(item=>item.id===selected);
  if(!profile)return;
  if(!readOnlyPreview && (isAthlete()||isFamily())) void applyAthleteLoginBackdrop(profile);
  void showNextSession(profile.id,$('athlete-profile-next'));
  if((isAthlete()||isFamily())&&!readOnlyPreview)void loadGritLeaderboard(profile.id,$('profile-grit-leaderboard'),$('profile-grit-score'));
  if(!readOnlyPreview) void loadAthleteUpdates(profile.id,$('athlete-profile-updates'));
  const image=$('athlete-profile-photo');
  if(image){image.dataset.athlete=profile.id;void profilePhoto(profile,image,$('athlete-profile-photo-placeholder'));}
  const photoForm=$('athlete-profile-photo-form');
  if(photoForm&&!readOnlyPreview) {
    listen('athlete-profile-photo-pick','click',()=> $('athlete-profile-photo-input')?.click());
    $('athlete-profile-photo-input')?.addEventListener('change',event=>{if(event.target.files?.length)photoForm.requestSubmit();});
    formAction('athlete-profile-photo-form',async(data,form)=>{
    const file=data.photo, account=user?.id, athleteId=profile.id;
    if(!file||!file.size)throw new Error('Choose a profile photo first.');
    if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)||file.size>5*1024*1024)throw new Error('Choose a JPEG, PNG, WebP, or HEIC photo under 5 MB.');
    const photo=await cleanProfilePhoto(file);
    if(account!==user?.id||!isAthlete())throw new Error('Your sign-in changed. Reopen your GRIT profile and try again.');
    await get(db.storage.from('grit-athlete-photos').upload(athleteId,photo,{upsert:true,contentType:'image/jpeg',cacheControl:'3600'}));
    await get(db.rpc('grit_set_athlete_photo',{target_athlete_id:athleteId}));
    await reloadProfiles();
    if(!form.isConnected||account!==user?.id)return;
    const updated=profiles.find(item=>item.id===athleteId);
    void profilePhoto(updated,$('athlete-profile-photo'),$('athlete-profile-photo-placeholder'));
    void applyAthleteLoginBackdrop(updated);
    form.reset();$('athlete-profile-photo-status').textContent='Profile photo updated.';
    },message=>{if($('athlete-profile-photo-status'))$('athlete-profile-photo-status').textContent=message;});
  }
  const bestForm=$('athlete-personal-bests-form');
  if(isFamily()&&profiles.length>1)listen('profile-athlete-select','change',event=>{selected=event.target.value;render();window.scrollTo(0,0);});
  if(bestForm){
    try{
      const rows=await get(db.from('grit_athlete_personal_bests').select('test,value,unit,achieved_on').eq('athlete_id',profile.id));
      if(!bestForm.isConnected||bestForm.dataset.athlete!==profile.id)return;
      for(const row of rows||[]){const value=bestForm.elements[`value_${row.test}`],date=bestForm.elements[`date_${row.test}`];if(value)value.value=row.value;if(date)date.value=row.achieved_on;}
    }catch(error){const status=$('athlete-personal-bests-status');if(status)status.textContent=`Could not load personal bests: ${explain(error)}`;}
    if(!readOnlyPreview&&(isCoach()||isAthlete()))formAction('athlete-personal-bests-form',async(data,form)=>{
      const rows=[];
      for(const [test,,unit] of PERSONAL_BESTS){const raw=String(data[`value_${test}`]||'').trim(),date=String(data[`date_${test}`]||'').trim();
        if(!raw&&!date)continue;
        if(!raw||!date||!Number.isFinite(Number(raw))||Number(raw)<=0)throw new Error('For each result, add both a positive value and the date it was achieved.');
        rows.push({athlete_id:profile.id,test,value:Number(raw),unit,achieved_on:date,recorded_by:user.id,updated_at:new Date().toISOString()});
      }
      if(!rows.length)throw new Error('Enter a personal best and its date before saving.');
      let previousId=null;
      try{const latest=await get(db.from('xp_logs').select('id').eq('athlete_id',profile.id).eq('event_type','breakthrough').order('awarded_at',{ascending:false}).limit(1).maybeSingle());previousId=latest?.id||null;}catch{/* Rewards may not be installed yet. */}
      await get(db.from('grit_athlete_personal_bests').upsert(rows,{onConflict:'athlete_id,test'}));
      let message='Personal bests saved.';
      try{const latest=await get(db.from('xp_logs').select('id,details').eq('athlete_id',profile.id).eq('event_type','breakthrough').order('awarded_at',{ascending:false}).limit(1).maybeSingle());if(latest&&latest.id!==previousId){const d=latest.details||{},sign=['dash_40_yard','shuttle_5_10_5'].includes(d.test)?'−':'+';message=`🔥 ${sign}${d.gain} ${d.unit} ${String(d.test||'').replaceAll('_',' ')} unlocked! +250 XP`;}}catch{/* Keep the successful save message. */}
      if(form.isConnected)$('athlete-personal-bests-status').textContent=message;
    },message=>{if($('athlete-personal-bests-status'))$('athlete-personal-bests-status').textContent=message;});
  }
  const futureForm=$('athlete-future-plans-form');
  try{
    const details=await get(db.from('grit_athlete_profile_details').select('future_plans,grit_motto,walk_up_song,favorite_movie,favorite_artist,funniest_recent_moment,funniest_grit_athlete,grit_instructor_to_watch').eq('athlete_id',profile.id).maybeSingle());
    if(futureForm?.isConnected)futureForm.elements.future_plans.value=details?.future_plans||'';
    const motto=$('athlete-profile-motto');if(motto)motto.textContent=details?.grit_motto||profile.grit_motto||'A personal reminder for the work ahead.';
    const funForm=$('athlete-profile-fun-form');if(funForm?.isConnected)for(const field of profileDetailsQuestionsForBinding){if(funForm.elements[field])funForm.elements[field].value=details?.[field]||'';}
  }
  catch(error){const status=$('athlete-future-plans-status')||$('athlete-profile-fun-status');if(status)status.textContent=`Could not load profile details: ${explain(error)}`;}
  if(futureForm){
    if(!readOnlyPreview&&(isCoach()||isAthlete()))formAction('athlete-future-plans-form',async(data,form)=>{
      await get(db.from('grit_athlete_profile_details').upsert({athlete_id:profile.id,future_plans:String(data.future_plans||'').trim(),updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'athlete_id'}));
      if(form.isConnected)$('athlete-future-plans-status').textContent='Future plans saved.';
    },message=>{if($('athlete-future-plans-status'))$('athlete-future-plans-status').textContent=message;});
  }
  const funForm=$('athlete-profile-fun-form');
  if(funForm&&!readOnlyPreview&&(isCoach()||isAthlete()))formAction('athlete-profile-fun-form',async(data,form)=>{
    const values=Object.fromEntries(profileDetailsQuestionsForBinding.map(key=>[key,String(data[key]||'').trim()]));
    const futurePlans=$('athlete-future-plans-form')?.elements.future_plans.value;
    if(futurePlans!==undefined)values.future_plans=String(futurePlans||'').trim();
    await get(db.from('grit_athlete_profile_details').upsert({athlete_id:profile.id,...values,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'athlete_id'}));
    const motto=$('athlete-profile-motto');if(motto)motto.textContent=values.grit_motto||profile.grit_motto||'A personal reminder for the work ahead.';
    if(form.isConnected)$('athlete-profile-fun-status').textContent='Profile details saved.';
  },message=>{if($('athlete-profile-fun-status'))$('athlete-profile-fun-status').textContent=message;});
}
function openBlueprintGuide(profile=null, blueprint=null) {
 let dialog=$('blueprint-guide-dialog');
 if(!dialog){dialog=document.createElement('dialog');dialog.id='blueprint-guide-dialog';dialog.setAttribute('aria-labelledby','blueprint-guide-title');document.body.append(dialog);}
 dialog.innerHTML=`<article class="blueprint-guide"><div class="row"><h2 id="blueprint-guide-title">Your GRIT Blueprint Guide</h2><button type="button" class="secondary" data-guide-close aria-label="Close guide">Close</button></div><p>Your Blueprint connects your strengths and priorities with the work you and your coach choose together.</p><h3>Make a plan</h3><p>Your coach reviews the overview, sport focus, longevity cues and up to three outside missions before publishing them to your home.</p><h3>Build consistency</h3><p>Check off each outside day as you complete it. Completing all three in the facility week earns the weekly consistency bonus once.</p><h3>Track your growth</h3><p>Five ranks recognize accumulated XP: Rookie, Contender, Competitor, All-GRIT and Elite. Performance targets are goals, not guaranteed outcomes; use consistent testing methods to compare results.</p><h3>Keep it age-fair</h3><p>When age-based leaderboards are available, they separate 12 &amp; Under from 13 &amp; Over. A coach helps each athlete choose appropriate work.</p><div class="actions">${profile?'<button type="button" data-guide-welcome>View athlete welcome</button>':''}<button type="button" data-guide-print>Print guide</button>${navigator.share?'<button type="button" class="secondary" data-guide-share>Share guide</button>':''}</div></article>`;
 dialog.querySelector('[data-guide-welcome]')?.addEventListener('click',()=>{dialog.close();void maybeWelcomeBlueprint(profile,$('athlete-blueprint-content'),blueprint,true);});
 dialog.querySelector('[data-guide-close]').addEventListener('click',()=>dialog.close());dialog.querySelector('[data-guide-print]').addEventListener('click',()=>window.print());dialog.querySelector('[data-guide-share]')?.addEventListener('click',async()=>{try{await navigator.share({title:'Your GRIT Blueprint Guide',text:'Your GRIT Blueprint connects your strengths and priorities to coach-reviewed training, three weekly outside missions, and five XP ranks. Compare performance using consistent tests and work with your coach to choose appropriate training.'});}catch(e){if(e?.name!=='AbortError')announce('Sharing is unavailable on this device.');}});
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
async function maybeWelcomeBlueprint(profile,root,blueprint,force=false) {
 if((!isAthlete()&&!force)||!profile?.id||!root?.isConnected)return;
 const key='grit-blueprint-welcome-'+profile.id;
 if(!force&&safeStorage('localStorage','getItem',key)==='yes')return;
 let seen=false;if(!force)try{const row=await get(db.from('grit_athletes').select('has_seen_blueprint_welcome').eq('id',profile.id).single());seen=!!row.has_seen_blueprint_welcome;}catch{/* local fallback */}
 if(seen||!root.isConnected||root.dataset.athlete!==profile.id)return;
 const first=String(profile.display_name||'ATHLETE').trim().split(/\s+/)[0],badge=(blueprint?.unlock_badges_json||[]).map(id=>PERFORMANCE_UNLOCK_BADGES.find(b=>b.id===id)).find(Boolean);
 const dialog=document.createElement('dialog');dialog.className='blueprint-welcome';dialog.setAttribute('aria-labelledby','blueprint-welcome-title');
 dialog.innerHTML=`<article><span class="eyebrow">YOUR GRIT BLUEPRINT</span><h2 id="blueprint-welcome-title">WELCOME TO THE GRIT, ${escape(first.toUpperCase())}</h2><p>${escape([profile.sport,profile.position].filter(Boolean).join(' · ')||'GRIT athlete')}</p><strong>LVL 1 · ROOKIE</strong><p>${escape((blueprint?.strengths_json||[])[0]||profile.strengths||'Bring the strengths you already have.')}</p>${badge?`<span class="unlock-badge">⚡ ${escape(badge.label)} · target</span>`:''}<ol class="blueprint-welcome-steps"><li>Show up · +100 XP</li><li>Three outside days · +150 XP</li><li>Beat a Blueprint baseline · +250 XP</li></ol><button type="button" data-welcome-done>LET’S GET TO WORK →</button></article>`;
 document.body.append(dialog);dialog.querySelector('[data-welcome-done]').addEventListener('click',async()=>{dialog.close?.();dialog.remove();if(force)return;safeStorage('localStorage','setItem',key,'yes');try{await get(db.rpc('grit_acknowledge_blueprint_welcome',{target:profile.id}));}catch{/* local acknowledgement remains */}});
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
function blueprintFacilityWeek() {
  const date=new Date(dayAtAppZone(new Date())+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()-((date.getUTCDay()+6)%7));
  return date.toISOString().slice(0,10);
}
async function loadAthleteBlueprint(profile,previewMode=false) {
 const root=$('athlete-blueprint-content'),id=profile?.id;if(!root||!id)return;root.dataset.athlete=id;
 try {
  const blueprint=await get(db.from('grit_blueprints').select('*').eq('athlete_id',id).eq('status','published').maybeSingle());
  if(!root.isConnected||root.dataset.athlete!==id)return;
  if(!blueprint){root.innerHTML='<p>Your coach’s published Blueprint will appear here.</p>';if(!previewMode)void maybeWelcomeBlueprint(profile,root,null);return;}
  const [missionResult,xpResult,metricResult,streakResult,turfResult,progressResult,growthBadgeResult]=await Promise.allSettled([
   get(db.from('grit_blueprint_missions').select('day_number').eq('blueprint_id',blueprint.id).eq('week_start',blueprintFacilityWeek())),
   get(db.from('athlete_xp').select('total').eq('athlete_id',id).maybeSingle()),
   get(db.from('grit_athlete_personal_bests').select('test,value,unit,achieved_on').eq('athlete_id',id)),
   get(db.rpc('grit_streak_count',{target:id})),
   blueprint.latest_turf_assessment_id?get(db.from('turf_assessments').select('id,diagnostic_overview_text,pillar_scores_json,priority_weak_pillars_json,published_at,generated_plan_id').eq('id',blueprint.latest_turf_assessment_id).eq('status','published').maybeSingle()):Promise.resolve(null),
   get(db.from('weak_link_progress').select('pillar,sessions_since_retest,last_retest_id').eq('athlete_id',id)),
   get(db.from('weak_link_badges').select('badge_code,awarded_at').eq('athlete_id',id))]);
  if(!root.isConnected||root.dataset.athlete!==id)return;
  const completed=missionResult.status==='fulfilled'?(missionResult.value||[]).map(x=>x.day_number):[],xp=xpResult.status==='fulfilled'?rankForXP(xpResult.value?.total||0):null;
  const badges=(blueprint.unlock_badges_json||[]).map(b=>PERFORMANCE_UNLOCK_BADGES.find(x=>x.id===b)).filter(Boolean).slice(0,3);
  const baseline=blueprint.metrics_snapshot_json||[],current=metricResult.status==='fulfilled'?(metricResult.value||[]):[];
  const turf=turfResult.status==='fulfilled'?turfResult.value:null,progress=progressResult.status==='fulfilled'?(progressResult.value||[]):[],growthBadges=growthBadgeResult.status==='fulfilled'?(growthBadgeResult.value||[]):[];
  let correctivePlan=null;if(turf?.generated_plan_id)try{correctivePlan=await get(db.from('turf_corrective_plans').select('id,plan_type,plan_json').eq('id',turf.generated_plan_id).eq('status','published').maybeSingle())}catch{/* Keep the assessment visible if the plan cannot be loaded. */}
  if(!root.isConnected||root.dataset.athlete!==id)return;
  const pillarNames={agility:'Agility & Foot Quickness',stability:'Single-Leg & Hip Stability',flow:'Body Flow & Elastic Rhythm',symmetry:'Change-of-Direction Symmetry'},badgeNames={weak_link_broken:'Weak Link Broken',locked_in_stick:'Locked-In Stick',clean_feet_mastered:'Clean Feet Mastered',hip_command_earned:'Hip Command Earned',symmetry_unlocked:'Symmetry Unlocked'};
  root.innerHTML=`${xp?`<div class="blueprint-level rank-${escape(xp.color)}"><strong>LVL ${xp.level} · ${escape(xp.name)}</strong><span>${xp.xp} XP</span>${streakResult.status==='fulfilled'?`<span title="Consecutive weeks with XP-earning activity">🔥 ${Number(streakResult.value)||0} week streak</span>`:''}<progress max="100" value="${xp.progress}" aria-label="Rank progress"></progress></div>`:''}
   <p class="blueprint-identity">${escape([blueprint.age_division,profile.sport,profile.position].filter(Boolean).join(' · '))}</p><h2>Coach’s Blueprint overview</h2><p>${escape(blueprint.coach_overview_note)}</p><button type="button" class="secondary" id="blueprint-listen">🔊 Listen</button>
   <h3>Built-in strengths</h3><p>${escape((blueprint.strengths_json||[]).join(' · ')||'Your coach will add your strengths.')}</p>
   <details class="blueprint-details"><summary>Movement and longevity focus</summary><h3>Movement priorities</h3><p>${escape((blueprint.growth_priorities_json||[]).join(' · ')||'Your coach will add your priorities.')}</p>
   <h3>Mindset and tempo</h3><p>${escape((blueprint.mindset_tempo_cues||[]).join(' · ')||'Build control and confidence with your coach.')}</p>
   </details><h3>Priority unlocks</h3>${badges.length?badges.map(b=>`<div><span class="unlock-badge">⚡ ${escape(b.label)} · target</span><p>${escape(b.translation)}</p></div>`).join(''):'<p>Your coach will choose your targets.</p>'}
   ${turf?`<section class="blueprint-weak-link"><h3>Movement, hip &amp; footwork</h3><p>${escape(turf.diagnostic_overview_text)}</p><strong>2× XP priority growth pillars</strong>${(turf.priority_weak_pillars_json||[]).map(p=>{const count=progress.find(x=>x.pillar===p&&x.last_retest_id===turf.id)?.sessions_since_retest||0;return `<p>${escape(pillarNames[p]||p)} · ${escape(count)}/6 sessions to retest</p><progress max="6" value="${Number(count)}" aria-label="${escape(pillarNames[p]||p)} mastery progress"></progress>`}).join('')}${growthBadges.length?`<p>${growthBadges.map(b=>`<span class="unlock-badge">${escape(badgeNames[b.badge_code]||b.badge_code)}</span>`).join(' ')}</p>`:''}${correctivePlan?.plan_type==='single'?`<button type="button" id="turf-corrective-start">Open corrective workout</button>`:''}</section>`:''}
   <details class="blueprint-details"><summary>Five core GRIT metrics</summary>${baseline.length?`<ul>${baseline.slice(0,5).map(m=>{const now=current.find(x=>x.test===m.test&&x.unit===m.unit);return `<li>${escape(m.test.replaceAll('_',' '))}: baseline ${escape(m.value)} ${escape(m.unit)} · current PR ${now?escape(now.value)+' '+escape(now.unit):'—'}</li>`}).join('')}</ul>`:'<p>No baseline tests recorded yet.</p>'}
   </details><details class="blueprint-details"><summary>Sport carryover and sustainability</summary><h3>In-sport carryover</h3><p>${escape(blueprint.sport_focus_text)}</p><h3>Longevity &amp; sustainability</h3><p>${escape(blueprint.longevity_plan_text)}</p>
   </details><details class="blueprint-details"><summary>Outside missions · ${completed.length}/3 this week</summary>${(blueprint.outside_3day_plan_json||[]).map((d,i)=>`<section class="blueprint-mission"><strong>Day ${i+1}${d.minutes?' · '+escape(d.minutes)+' min target':''}</strong>${(d.items||[]).map((item,j)=>{const exercise=exercises.find(e=>e.name===item.name&&!e.reviewRequired),key=String(item.name||'').trim().toLowerCase().replaceAll(' ','-'),picture=exercise&&Object.hasOwn(exercisePhotos,key)?exercisePhotos[key][0]:null;return `<div class="blueprint-movement">${picture?`<img src="./images/exercise-technique/${escape(picture)}" alt="" loading="lazy">`:''}<p>${escape(item.name)} · ${escape(item.prescription)}${badgeMarkup([item.name,item.prescription].join(' '))}</p>${exercise?`<button type="button" class="secondary" data-blueprint-how="${i}:${j}">How to</button>`:''}</div>`}).join('')}${!previewMode&&isAthlete()?`<button type="button" data-blueprint-day="${i+1}" ${completed.includes(i+1)?'disabled':''}>${completed.includes(i+1)?'✓ Completed':'Mark completed'}</button>`:''}</section>`).join('')}<p id="blueprint-mission-status" role="status"></p></details>`;
  if(correctivePlan?.plan_type==='single')root.querySelector('#turf-corrective-start')?.addEventListener('click',()=>openTurfCorrective(profile,correctivePlan,previewMode));
  root._blueprint=blueprint;
  if(!previewMode)void maybeWelcomeBlueprint(profile,root,blueprint);
  root.querySelectorAll('[data-blueprint-how]').forEach(button=>button.addEventListener('click',()=>{const [day,index]=button.dataset.blueprintHow.split(':').map(Number),item=blueprint.outside_3day_plan_json?.[day]?.items?.[index],exercise=exercises.find(e=>e.name===item?.name&&!e.reviewRequired);if(!exercise)return;const dialog=document.createElement('dialog');dialog.className='blueprint-today-dialog';dialog.setAttribute('aria-labelledby','blueprint-how-title');dialog.innerHTML=`<section><div class="row"><h2 id="blueprint-how-title">${escape(exercise.name)}</h2><button type="button" class="secondary" data-how-close>Close</button></div>${exercisePhotosMarkup(exercise)}<ol>${stepsForExercise(exercise).map(step=>`<li>${escape(step)}</li>`).join('')}</ol><p>${escape(item.prescription)}</p></section>`;document.body.append(dialog);dialog.querySelector('[data-how-close]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}));
  root.querySelector('#blueprint-listen')?.addEventListener('click',()=>{if('speechSynthesis' in window){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(blueprint.coach_overview_note));}});
  root.querySelectorAll('[data-blueprint-day]').forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;try{const result=await get(db.rpc('grit_complete_blueprint_day',{target:id,day_number:Number(button.dataset.blueprintDay)}));await loadAthleteBlueprint(profile,previewMode);const status=$('blueprint-mission-status');if(status){status.closest('details').open=true;status.textContent=result.weekly_bonus_xp?`Three outside days complete · +${result.bonus_xp} XP!`:result.priority_xp?`Priority mission complete · +${result.priority_xp} XP!`:'Mission recorded.';}}catch(e){button.disabled=false;const status=$('blueprint-mission-status');if(status)status.textContent=explain(e);}}));
 }catch(e){if(root.isConnected&&root.dataset.athlete===id)root.textContent='Your Blueprint is not available yet.';}
}
function openTurfCorrective(profile,plan,previewMode=false){
 const items=plan.plan_json?.days?.[0]?.items||[];if(!items.length)return;
 const dialog=document.createElement('dialog');dialog.className='blueprint-today-dialog blueprint-session-stepper';dialog.setAttribute('aria-labelledby','turf-corrective-title');dialog.innerHTML=`<section><div class="row"><h2 id="turf-corrective-title">Your corrective workout</h2><button type="button" class="secondary" data-close>Close</button></div><p>${escape(plan.plan_json?.minutes||'')} min · work with control and rest between efforts.</p><div data-current></div><div class="actions"><button type="button" class="secondary" data-back>← Back</button><span data-position aria-live="polite"></span><button type="button" data-next>Next →</button></div>${!previewMode&&isAthlete()?'<button type="button" data-finish disabled>Complete workout</button>':''}<p data-status role="status"></p></section>`;document.body.append(dialog);const checks=items.map(()=>false);let index=0;const finish=dialog.querySelector('[data-finish]');
 const show=()=>{const item=items[index];dialog.querySelector('[data-current]').innerHTML=`<label class="blueprint-session-movement"><input type="checkbox" data-check ${checks[index]?'checked':''}><span><strong>${escape(item.name)}</strong><small>${escape(item.prescription)}</small>${badgeMarkup(item.name)}</span></label>`;dialog.querySelector('[data-position]').textContent=`${index+1} / ${items.length}`;dialog.querySelector('[data-back]').disabled=index===0;dialog.querySelector('[data-next]').disabled=index===items.length-1;if(finish)finish.disabled=!checks.every(Boolean);dialog.querySelector('[data-check]').addEventListener('change',event=>{checks[index]=event.target.checked;if(finish)finish.disabled=!checks.every(Boolean)})};
 dialog.querySelector('[data-back]').addEventListener('click',()=>{index--;show()});dialog.querySelector('[data-next]').addEventListener('click',()=>{index++;show()});dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});finish?.addEventListener('click',async()=>{finish.disabled=true;try{const result=await get(db.rpc('grit_complete_turf_corrective',{target:profile.id,plan_id:plan.id,checks}));dialog.querySelector('[data-status]').textContent=result.bonus_xp?`Workout complete · +${result.bonus_xp} XP!`:'Today’s corrective workout was already recorded.';void loadAthleteBlueprint(profile,false)}catch(e){dialog.querySelector('[data-status]').textContent=explain(e);finish.disabled=false}});show();dialog.showModal();
}
function openAthleteToday(profile,plan) {
 const items=Array.isArray(plan.exercises)?plan.exercises:[];if(!items.length)return;
 const dialog=document.createElement('dialog');dialog.className='blueprint-today-dialog blueprint-session-stepper';dialog.setAttribute('aria-labelledby','blueprint-today-title');
 dialog.innerHTML=`<section><div class="row"><h2 id="blueprint-today-title">${escape(plan.title)}</h2><button type="button" class="secondary" data-today-close>Close</button></div><p>Complete each movement, then finish your session.</p><div data-today-current></div><div class="actions"><button type="button" class="secondary" data-today-back>← Back</button><span data-today-position aria-live="polite"></span><button type="button" data-today-next>Next →</button></div><button type="button" data-today-finish disabled>Finish today’s session</button><p data-today-status role="status"></p></section>`;
 document.body.append(dialog);const checks=items.map(()=>false);let index=0;
 const display=()=>{const item=items[index];dialog.querySelector('[data-today-current]').innerHTML=`<label class="blueprint-session-movement"><input type="checkbox" data-today-check ${checks[index]?'checked':''}><span><strong>${escape(item.name)}</strong><small>${escape(item.sets||'')} sets · ${escape(item.reps||'')} · ${escape(item.cue||'')}</small>${badgeMarkup([item.name,item.cue].filter(Boolean).join(' '))}</span></label>`;dialog.querySelector('[data-today-position]').textContent=`${index+1} / ${items.length}`;dialog.querySelector('[data-today-back]').disabled=index===0;dialog.querySelector('[data-today-next]').disabled=index===items.length-1;dialog.querySelector('[data-today-finish]').disabled=!checks.every(Boolean);dialog.querySelector('[data-today-check]').addEventListener('change',event=>{checks[index]=event.target.checked;dialog.querySelector('[data-today-finish]').disabled=!checks.every(Boolean)});};
 dialog.querySelector('[data-today-back]').addEventListener('click',()=>{index--;display()});dialog.querySelector('[data-today-next]').addEventListener('click',()=>{index++;display()});dialog.querySelector('[data-today-close]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 const finish=dialog.querySelector('[data-today-finish]');finish.addEventListener('click',async()=>{finish.disabled=true;try{const result=await get(db.rpc('grit_complete_today_workout',{target:profile.id,workout:plan.id,checks}));dialog.querySelector('[data-today-status]').textContent=result.bonus_xp?`Session complete · +${result.bonus_xp} XP!`:'This workout was already recorded.';void loadAthleteBlueprint(profile,false);}catch(e){dialog.querySelector('[data-today-status]').textContent=explain(e);finish.disabled=false;}});
 display();if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
async function bindAthleteHome(profile, previewMode = false) {
  const id=profile?.id;
  if (!id) return;
  listen('blueprint-guide-open','click',()=>openBlueprintGuide(profile,$('athlete-blueprint-content')?._blueprint));
  void loadAthleteBlueprint(profile,previewMode);
  if(!previewMode) bindFamilyHomeScreenPrompt();
  if(!previewMode && (isAthlete()||isFamily())) void applyAthleteLoginBackdrop(profile);
  const image=$('athlete-home-photo');
  if (image) { image.dataset.athlete=id; void profilePhoto(profile,image,$('athlete-home-photo-placeholder')); }
  void showNextSession(id,$('athlete-home-next'));
  if(!previewMode) void loadAthleteUpdates(id,$('athlete-home-updates'));
  void showImportedProgressNotes(id,$('athlete-home-progress-list'));
  if (!previewMode && (isAthlete()||isFamily())) {
    void loadGritLeaderboard(id,$('grit-level-summary'));
  }
  const training=$('athlete-home-training');
  if (!training) return;
  training.dataset.athlete=id;
  try {
    const plans=await readSchedule(id);
    if (!training.isConnected||training.dataset.athlete!==id) return;
    const current=plans.find(plan=>plan.scheduled_on===dayAtAppZone(Date.now()));
    if(!current){training.innerHTML='<p>No workout is assigned for today.</p>';return;}
    const items=Array.isArray(current.exercises)?current.exercises:[];
    training.innerHTML=`<h3>${escape(current.title)}</h3><p>${items.length} movements · ${escape(current.scheduled_on)}</p>${items.length&&!previewMode&&isAthlete()?'<button type="button" id="athlete-start-today">Start session →</button>':compactWorkoutMarkup(current.title,current.scheduled_on,items,'compact-workout athlete-current-workout',current.brief_text)}`;
    listen('athlete-start-today','click',()=>openAthleteToday(profile,current));
  } catch(error) {
    if(training.isConnected&&training.dataset.athlete===id) training.textContent='Your assigned training could not be loaded. '+explain(error);
  }
  if (previewMode) listen('athlete-preview-profile','change',event=>{selected=event.target.value;render();});
}
function bindAthletePreview() {
  const profile=coached().find(item=>item.id===selected);
  listen('athlete-preview-profile','change',event=>{selected=event.target.value;render();});
  const requestedSection=location.hash.split('/')[1]||'home';
  const section=requestedSection==='progress'?'profile':requestedSection;
  if(!profile)return;
  if(section==='home') void bindAthleteHome(profile,true);
  if(section==='profile') void bindAthleteProfile(true);
  if(section==='training') void loadAthleteHomework(profile.id);
  if(section==='challenges') bindChallenges(true);
  if(section==='anatomy') bindAnatomy(true);
  if(section==='library') bindLibrary(true);
}
async function loadCoachTodaySessions(quiet=false) {
  const list = $('today-sessions'), count = $('today-session-count');
  const week = $('week-sessions'), weekCount = $('week-session-count');
  const coach = user?.id;
  if (!list || !count || !isCoach()) return;
  if(!quiet) list.innerHTML = '<li>Loading today’s sessions…</li>';
  try {
    const rows = await get(db.from('grit_appointments').select('athlete_id,starts_at').order('starts_at').limit(1000));
    if (!list.isConnected || coach !== user?.id) return;
    const profiles = coached();
    const todayKey = dayAtAppZone(Date.now());
    const weekKeys = Array.from({length:7},(_,offset)=>{
      const date = new Date(todayKey + 'T12:00:00Z');
      date.setUTCDate(date.getUTCDate()+offset);
      return date.toISOString().slice(0,10);
    });
    const visibleRows = rows.filter(row => weekKeys.includes(dayAtAppZone(row.starts_at)) && profiles.some(a=>a.id===row.athlete_id));
    const todayRows = visibleRows.filter(row => dayAtAppZone(row.starts_at) === todayKey);
    count.textContent = todayRows.length + (todayRows.length === 1 ? ' session on today’s schedule.' : ' sessions on today’s schedule.');
    list.innerHTML = todayRows.length ? todayRows.map(row => {
      const athlete = profiles.find(a=>a.id===row.athlete_id);
      return `<li class="today-session"><time>${escape(sessionTimeLabel(row.starts_at))}</time><strong>${escape(athlete?.display_name||'Athlete')}</strong>
        <div class="session-actions"><button class="secondary" type="button" data-daily-session="${escape(row.athlete_id)}">Open session</button><button type="button" data-week-workout="${escape(row.athlete_id)}" data-workout-date="${escape(dayAtAppZone(row.starts_at))}">Build today’s workout</button><button class="secondary" type="button" data-week-note="${escape(row.athlete_id)}">Note</button></div></li>`;
    }).join('') : '<li>No individual GRIT sessions are listed for today.</li>';
    if (week && weekCount) {
      weekCount.textContent = `${visibleRows.length} session${visibleRows.length===1?'':'s'}`;
      week.innerHTML = weekKeys.map((key,index)=>{
        const dayRows = visibleRows.filter(row=>dayAtAppZone(row.starts_at)===key);
        const date = new Date(key+'T12:00:00Z');
        const dayLabel = index===0 ? 'Today' : index===1 ? 'Tomorrow' : new Intl.DateTimeFormat(undefined,{timeZone:'UTC',weekday:'long',month:'short',day:'numeric'}).format(date);
        return `<section class="week-day"><h3>${escape(dayLabel)}<span>${dayRows.length} session${dayRows.length===1?'':'s'}</span></h3>${dayRows.length ? `<ul class="list">${dayRows.map(row=>{
          const athlete=profiles.find(a=>a.id===row.athlete_id);
          return `<li class="today-session"><time>${escape(sessionTimeLabel(row.starts_at))}</time><strong>${escape(athlete?.display_name||'Athlete')}</strong><div class="session-actions"><button class="secondary" type="button" data-daily-session="${escape(row.athlete_id)}">Open session</button><button type="button" data-week-workout="${escape(row.athlete_id)}" data-workout-date="${escape(dayAtAppZone(row.starts_at))}">Build workout</button><button class="secondary" type="button" data-week-note="${escape(row.athlete_id)}">Note</button></div></li>`;
        }).join('')}</ul>` : '<p class="field-help">No individual GRIT sessions scheduled.</p>'}</section>`;
      }).join('');
    }
  } catch (error) {
    if (list.isConnected && coach === user?.id) {
      count.textContent = 'Today’s schedule is unavailable.';
      list.textContent = explain(error);
      if(weekCount) weekCount.textContent='Schedule unavailable';
      if(week) week.textContent=explain(error);
    }
  }
}
function bindHome() {
  if(isAthlete() && profiles.length) { void bindAthleteHome(profiles[0]); return; }
  document.querySelectorAll('[data-guest-scroll]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.guestScroll)?.scrollIntoView({behavior:'smooth',block:'start'})));
  if(!user) {
    return;
  }
  listen('home-login','click',()=>openCoachPin());
  if (isCoach()) { void loadCoachProgramRequests(); bindCoachNotifications(); }
  if (!isCoach()) { bindFamilyHomeScreenPrompt(); return; }
  bindCircuit();
  const handleSessionAction = event => {
    const button=event.target.closest('[data-daily-session],[data-week-workout],[data-week-note]');
    if (!button) return;
    const athlete=coached().find(profile=>profile.id===button?.dataset.dailySession);
    const id=button?.dataset.weekWorkout||button?.dataset.weekNote;
    const target=athlete||coached().find(profile=>profile.id===id);
    if (!target) return;
    selected=target.id;
    if(button.hasAttribute('data-week-workout')) workoutAthleteIntent=target.id;
    location.hash=button.hasAttribute('data-week-note') || button.hasAttribute('data-week-workout') ? '#program' : '#session';
    if(button.hasAttribute('data-week-workout')) setTimeout(()=>{
      const form=$('plan-form');
      if(!form?.isConnected) return;
      $('generator-disclosure').open=true;
      $('brief-mode').value='dictate';
      $('brief-input-area').hidden=false;
      $('plan-athlete').value=target.id;
      form.elements.start.value=button.dataset.workoutDate||today();
      $('workout-brief').value='Session for '+target.display_name+'. Add this week’s muscle focus, session details, and any readiness notes. ';
      $('brief-athlete-status').hidden=false;
      $('brief-athlete-status').textContent='Workout athlete locked to '+target.display_name+'. Dictate or type the session focus; their name is already selected.';
      $('generator-disclosure')?.scrollIntoView({block:'start',behavior:'smooth'});
      $('workout-brief').focus({preventScroll:true});
    },100);
    if(button.hasAttribute('data-week-note')) setTimeout(()=>{
      const form=$('voice-note-form'); if(!form?.isConnected) return;
      form.hidden=false; form.elements.athlete.value=target.id; form.scrollIntoView({block:'center'}); form.elements.note.focus();
    },80);
  };
  listen('today-sessions','click',handleSessionAction);
  listen('week-sessions','click',handleSessionAction);
  void loadCoachTodaySessions();
}
function bindDashboard() {
  listen('family-blueprint-guide','click',()=>openBlueprintGuide());
  if(isAthlete()) { void bindAthleteHome(profiles[0]); return; }
  if(!isFamily()) return;
  bindFamilyHomeScreenPrompt();
  bindFamilyNotifications();
  profiles.forEach(profile=>{
    void showNextSession(profile.id,$(`family-next-${profile.id}`));
    const image=document.querySelector(`[data-family-photo="${CSS.escape(profile.id)}"]`);
    if(image) { image.dataset.athlete=profile.id; void profilePhoto(profile,image,image.parentElement?.querySelector('span')); }
  });
}
function bindAboutPage() {
  document.querySelectorAll('[data-guest-scroll]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.guestScroll)?.scrollIntoView({behavior:'smooth',block:'start'})));
  bindFamilyHomeScreenPrompt();
}
async function loadAthleteUpdates(athleteId, container) {
  if(!container || !athleteId) return;
  try {
    const rows=await get(db.from('grit_notifications').select('id,title,body,created_at')
      .eq('athlete_id',athleteId).order('created_at',{ascending:false}).limit(100));
    if(!container.isConnected) return;
    const feed=container.querySelector('.athlete-update-feed');
    if(!feed) return;
    const familyAlerts=rows.filter(row=>/^\[(?:URGENT|NEWS)\]\s/i.test(row.title)).slice(0,5);
    feed.innerHTML=familyAlerts.length ? `<ul class="athlete-update-list">${familyAlerts.map(row=>`<li><strong>${escape(row.title)}</strong><p>${escape(row.body)}</p><time>${escape(new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(row.created_at)))}</time></li>`).join('')}</ul>` : '<p>No urgent updates or news right now.</p>';
  } catch(error) { const feed=container.querySelector('.athlete-update-feed'); if(feed) feed.innerHTML='<p>Updates will appear here when available.</p>'; }
}
async function refreshFamilyNotificationFeed() {
  const feed=$('family-notification-feed');
  if(!feed || !isFamily()) return;
  const ids=profiles.map(profile=>profile.id);
  if(!ids.length) { feed.innerHTML='<p>Link an athlete profile to see coach updates here.</p>'; return; }
  try {
    const rows=await get(db.from('grit_notifications').select('id,athlete_id,title,body,created_at')
      .in('athlete_id',ids).order('created_at',{ascending:false}).limit(100));
    if(!feed.isConnected) return;
    const familyAlerts=rows.filter(row=>/^\[(?:URGENT|NEWS)\]\s/i.test(row.title));
    feed.innerHTML=familyAlerts.length?`<ul class="family-notification-list">${familyAlerts.map(row=>{
      const athlete=profiles.find(profile=>profile.id===row.athlete_id);
      return `<li><div class="row"><strong>${escape(row.title)}</strong><time>${escape(new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(row.created_at)))}</time></div>
        <p>${escape(row.body)}</p><small>${escape(athlete?.display_name||'Your GRIT athlete')}</small></li>`;
    }).join('')}</ul>`:'<p>No urgent updates or news yet.</p>';
  } catch(error) { if(feed.isConnected) feed.innerHTML=`<p>Updates could not be loaded. ${escape(explain(error))}</p>`; }
}
function base64UrlToBytes(value) {
  const base64=value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4);
  return Uint8Array.from(atob(base64),character=>character.charCodeAt(0));
}
function bindFamilyNotifications() {
  const button=$('family-notifications-toggle'), status=$('family-notifications-status');
  if(!button||!isFamily()) return;
  const setStatus=message=>{if(status)status.textContent=message;};
  const update=async()=>{
    if(typeof Notification==='undefined'||!('serviceWorker'in navigator)||!('PushManager'in window)) {
      button.disabled=true; setStatus('Push alerts are not supported in this browser. You can still read coach updates in this portal.'); return;
    }
    try {
      const registration=await navigator.serviceWorker.ready;
      const subscription=await registration.pushManager.getSubscription();
      button.textContent=subscription?'Turn off notifications':'Turn on notifications';
      button.dataset.enabled=String(Boolean(subscription));
      if(Notification.permission==='denied') setStatus('Notifications are blocked in browser settings. You can still read coach updates here.');
      else if(subscription) setStatus('Push notifications are on for this device.');
      else if(isAppleMobileDevice()&&!isStandaloneApp()) setStatus('On iPhone or iPad, add GRIT to your Home Screen and open it there before turning on notifications.');
      else setStatus('Notifications are optional. You can turn them off here any time.');
    } catch { setStatus('Push setup is unavailable in this browser. Coach updates will still appear here.'); }
  };
  listen('family-notifications-toggle','click',async()=>{
    button.disabled=true;
    try {
      const registration=await navigator.serviceWorker.ready;
      const existing=await registration.pushManager.getSubscription();
      if(existing) {
        await get(db.from('grit_push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',existing.endpoint));
        await existing.unsubscribe();
        setStatus('Notifications are off for this device.');
      } else {
        if(isAppleMobileDevice()&&!isStandaloneApp()) throw new Error('Add GRIT to your Home Screen and open it there first.');
        const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
        if(permission!=='granted') throw new Error('Notifications were not enabled. Check your device notification settings to allow them.');
        const {data:config,error:configError}=await db.functions.invoke('grit-notifications',{body:{action:'public-key'}});
        if(configError||!config?.public_key) throw new Error('Push notifications are not available right now. Try again later.');
        const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64UrlToBytes(config.public_key)});
        const details=subscription.toJSON();
        try {
          await get(db.from('grit_push_subscriptions').upsert({user_id:user.id,endpoint:subscription.endpoint,
            p256dh:details.keys?.p256dh,auth_key:details.keys?.auth,expiration_time:subscription.expirationTime?new Date(subscription.expirationTime).toISOString():null,
            updated_at:new Date().toISOString()},{onConflict:'endpoint'}));
        } catch(error) { await subscription.unsubscribe(); throw error; }
        setStatus('Notifications are on for this device.');
      }
      await update();
    } catch(error) { setStatus(error.message||'Notification settings could not be saved.'); }
    finally { button.disabled=false; }
  });
  void update();
  void refreshFamilyNotificationFeed();
}
function isAppleMobileDevice() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
}
function bindCoachNotifications() {
  formAction('coach-notification-form',async(data,form)=>{
    const target=coached().find(profile=>profile.id===data.athlete_id);
    const status=$('coach-notification-status');
    if(!target) throw new Error('Choose an athlete from your roster.');
    const classification=String(data.classification||'').trim().toLowerCase();
    const title=String(data.title||'').trim(), body=String(data.body||'').trim();
    if(!['urgent','news'].includes(classification)) throw new Error('Choose Urgent or News to send a family notification.');
    if(!title||title.length>88||!body||body.length>300) throw new Error('Add a headline and a message under 300 characters.');
    if(user?.app_metadata?.role!=='coach') throw new Error('Coach access is required to send a family update.');
    const {data:result,error}=await db.functions.invoke('grit-notifications',{body:{action:'send',athlete_id:target.id,title,body,classification}});
    if(error) throw new Error(error.message||'The update could not be sent.');
    form.reset();
    if(status) status.textContent=`${classification==='urgent'?'Urgent':'News'} update saved for ${result?.family_count||0} linked family account${result?.family_count===1?'':'s'}; push alert sent to ${result?.devices_sent||0} opted-in device${result?.devices_sent===1?'':'s'}.`;
    await refreshCoachNotificationHistory();
  },message=>{const status=$('coach-notification-status');if(status)status.textContent=message;});
  void refreshCoachNotificationHistory();
}
async function refreshCoachNotificationHistory(){
  const target=$('coach-notification-history-list');
  if(!target||!isCoach()||!user)return;
  const coach=user.id;
  try{
    const rows=await get(db.from('grit_notifications').select('id,athlete_id,title,body,created_at')
      .eq('coach_id',coach).order('created_at',{ascending:false}).limit(10));
    if(!target.isConnected||user?.id!==coach)return;
    target.innerHTML=rows.length?`<ul class="family-notification-list">${rows.map(row=>{
      const athlete=coached().find(item=>item.id===row.athlete_id);
      return `<li><div class="row"><strong>${escape(row.title)}</strong><time>${escape(new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(row.created_at)))}</time></div>
        <p>${escape(row.body)}</p><small>${escape(athlete?.display_name||'Athlete')}</small></li>`;
    }).join('')}</ul>`:'<p>No family updates sent yet.</p>';
  }catch(error){if(target.isConnected&&user?.id===coach)target.innerHTML=`<p>Recent updates could not be loaded. ${escape(explain(error))}</p>`;}
}
function blueprintBuilderMarkup() {
  const options=exercises.filter(e=>e.home && !e.reviewRequired).map(e=>`<option value="${escape(e.name)}">${escape(e.name)}</option>`).join('');
  return `<details class="panel blueprint-builder"><summary><strong>Create / Update Your GRIT Blueprint</strong></summary>
    <p class="field-help">Select an athlete, dictate or type notes, then review every field before publishing.</p>
    <form id="blueprint-form"><label>Coaching notes<textarea name="notes" maxlength="3000" rows="3"></textarea></label><div class="actions"><button type="button" class="secondary" id="blueprint-dictate">Dictate notes</button><button type="button" class="secondary" id="blueprint-suggest">Generate suggestions</button></div>
    <label>Coach’s Blueprint overview<textarea name="overview" maxlength="4000" rows="3"></textarea></label>
    <label>Built-in strengths <small>(comma separated)</small><input name="strengths" maxlength="1000"></label>
    <label>Movement priorities <small>(comma separated)</small><input name="priorities" maxlength="1000"></label>
    <label>Mindset and tempo cues <small>(comma separated)</small><input name="cues" maxlength="1000"></label>
    <label>Sport carryover<textarea name="sport_focus" maxlength="2000" rows="2"></textarea></label>
    <label>Longevity and sustainability<textarea name="longevity" maxlength="2000" rows="2"></textarea></label>
    <label>Age division<select name="age"><option value="">Not set</option><option>12 &amp; Under</option><option>13 &amp; Over</option></select></label>
    <fieldset><legend>Performance unlock targets</legend><div class="blueprint-badges">${PERFORMANCE_UNLOCK_BADGES.map(b=>`<label><input type="checkbox" name="badge" value="${escape(b.id)}"> ${escape(b.label)}</label>`).join('')}</div></fieldset>
    <h3>Three outside missions</h3>${[1,2,3].map(n=>`<fieldset><legend>Day ${n}</legend><label>Target minutes <input name="minutes${n}" type="number" min="5" max="90" inputmode="numeric" placeholder="Optional"></label>${[1,2,3].map(j=>`<label>Exercise ${j}<select name="exercise${n}_${j}"><option value="">Choose an exercise</option>${options}</select></label><label>Sets, reps and tempo<input name="dose${n}_${j}" maxlength="200" placeholder="2 sets × 6 reps · 3-sec lowering"></label>`).join('')}</fieldset>`).join('')}
    <div class="actions"><button type="button" id="blueprint-save">Save draft</button><button type="button" id="blueprint-publish">Approve &amp; Publish to Athlete Home</button></div><p id="blueprint-status" role="status"></p></form></details>`;
}
function blueprintValues(form) {
  const f=form.elements, list=v=>v.split(',').map(x=>x.trim()).filter(Boolean);
  return {coach_overview_note:f.overview.value.trim(),strengths_json:list(f.strengths.value),growth_priorities_json:list(f.priorities.value),mindset_tempo_cues:list(f.cues.value),unlock_badges_json:[...form.querySelectorAll('[name=badge]:checked')].map(x=>x.value),sport_focus_text:f.sport_focus.value.trim(),longevity_plan_text:f.longevity.value.trim(),age_division:f.age.value||null,metrics_snapshot_json:[],outside_3day_plan_json:[1,2,3].map(n=>({minutes:f[`minutes${n}`].value?Number(f[`minutes${n}`].value):null,items:[1,2,3].filter(j=>f[`exercise${n}_${j}`].value).map(j=>({name:f[`exercise${n}_${j}`].value,prescription:f[`dose${n}_${j}`].value.trim()}))}))};
}
async function loadBlueprintDraft(id) {
  const form=$('blueprint-form'),status=$('blueprint-status');if(!form)return;
  form.reset();form.dataset.athlete=id||'';delete form.dataset.draft;delete form._baseline;
  if(!id){status.textContent='Choose an athlete first.';return;}
  status.textContent='Loading Blueprint…';
  try { const rows=await get(db.from('grit_blueprints').select('*').eq('athlete_id',id).in('status',['draft','published']));
    if(!form.isConnected||form.dataset.athlete!==id)return;
    const b=rows.find(r=>r.status==='draft')||rows.find(r=>r.status==='published');
    if(b){form._baseline=Array.isArray(b.metrics_snapshot_json)?b.metrics_snapshot_json:[];if(b.status==='draft')form.dataset.draft=b.id;const f=form.elements;f.overview.value=b.coach_overview_note||'';f.strengths.value=(b.strengths_json||[]).join(', ');f.priorities.value=(b.growth_priorities_json||[]).join(', ');f.cues.value=(b.mindset_tempo_cues||[]).join(', ');f.sport_focus.value=b.sport_focus_text||'';f.longevity.value=b.longevity_plan_text||'';f.age.value=b.age_division||'';form.querySelectorAll('[name=badge]').forEach(x=>x.checked=(b.unlock_badges_json||[]).includes(x.value));for(let n=1;n<=3;n++){f[`minutes${n}`].value=b.outside_3day_plan_json?.[n-1]?.minutes||'';for(let j=1;j<=3;j++){const item=b.outside_3day_plan_json?.[n-1]?.items?.[j-1];if(item){f[`exercise${n}_${j}`].value=item.name;f[`dose${n}_${j}`].value=item.prescription;}}}}
    status.textContent=b?'Blueprint loaded. Review changes before publishing.':'Start a new draft.';
    if(form._pendingSuggestion?.id===id){const notes=form._pendingSuggestion.notes;delete form._pendingSuggestion;form.elements.notes.value=notes;applyBlueprintSuggestion(form);}
  } catch(e){if(form.dataset.athlete===id){if(form._pendingSuggestion?.id===id)delete form._pendingSuggestion;status.textContent='Blueprint unavailable: '+explain(e);}}
}
function applyBlueprintSuggestion(form) {
 const athlete=coached().find(a=>a.id===form.dataset.athlete);if(!athlete)return announce('Choose an athlete first.');
 const f=form.elements,p=parseBlueprintNotes(f.notes.value),name=athlete.display_name;
 f.overview.value=`${name}, build on ${p.strengths.length?p.strengths.join(' and ').toLowerCase():'the strengths you bring'}. We will develop ${p.focuses.length?p.focuses.join(', ').toLowerCase():'movement control'} with intention and confidence.`;
 f.strengths.value=p.strengths.join(', ');f.priorities.value=p.focuses.join(', ');f.cues.value=/slow|tempo|intentional/i.test(f.notes.value)?'Intentional tempo':'';
 f.sport_focus.value=`Build controlled force and movement that carries over to ${athlete.sport||p.sport||'your sport'}. Review progress with your coach.`;
 f.longevity.value='Build hip and shoulder control, decelerate under control, and use a slow lowering tempo. Stop for pain or loss of form.';
 if(p.ageDivision)f.age.value=Number.parseInt(p.ageDivision,10)<=12?'12 & Under':'13 & Over';
 form.querySelectorAll('[name=badge]').forEach(x=>x.checked=p.badges.includes(x.value));
 const focus=p.focuses.join(' ').toLowerCase();
 const plans=[['Supported split squat',/adductor/.test(focus)?'Lateral lunge':'Single-leg glute bridge','Dead bug'],['Push-up','Bird dog','Side plank from knees'],['Reverse lunge','Single-leg hinge reach','Forearm plank']];
 plans.forEach((day,i)=>{f[`minutes${i+1}`].value=p.minutes&&p.minutes>=5&&p.minutes<=90?p.minutes:'';day.forEach((name,j)=>{const exercise=f[`exercise${i+1}_${j+1}`],dose=f[`dose${i+1}_${j+1}`];if([...exercise.options].some(o=>o.value===name)){exercise.value=name;dose.value=/plank/i.test(name)?'2 sets × 20 sec · breathe and hold steady':'2 sets × 6 reps · 3-sec lowering';}})});
 $('blueprint-status').textContent='Suggestions only. Review the exercises, duration and every section before publishing.';
}
function requestBlueprintSuggestion(form) {
 const match=matchBlueprintAthlete(form.elements.notes.value,coached());
 if(match.requested&&!match.athlete){$('blueprint-status').textContent='Name not matched uniquely. Choose an athlete and correct the spoken name before generating.';return;}
 if(match.athlete&&match.athlete.id!==form.dataset.athlete){const selector=$('roster-athlete');form._pendingSuggestion={id:match.athlete.id,notes:form.elements.notes.value};selector.value=match.athlete.id;selector.dispatchEvent(new Event('change',{bubbles:true}));return;}
 applyBlueprintSuggestion(form);
}
function bindBlueprintBuilder() {
 const form=$('blueprint-form');if(!form)return;
 listen('blueprint-dictate','click',e=>dictateInto(form.elements.notes,e.currentTarget,()=>{if(matchBlueprintAthlete(form.elements.notes.value,coached()).requested)requestBlueprintSuggestion(form);}));
 listen('blueprint-suggest','click',()=>requestBlueprintSuggestion(form));
 async function save(publish){const id=form.dataset.athlete;if(!id||!coached().some(a=>a.id===id))return announce('Choose an athlete first.');const status=$('blueprint-status'),value=blueprintValues(form),buttons=form.querySelectorAll('button');if(value.outside_3day_plan_json.some(d=>d.minutes!==null&&(!Number.isInteger(d.minutes)||d.minutes<5||d.minutes>90))){status.textContent='Target minutes must be between 5 and 90.';return;}buttons.forEach(b=>b.disabled=true);status.textContent='Saving…';try{
  let bests=form._baseline;
  if(!bests?.length){const athlete=coached().find(a=>a.id===id),all=await get(db.from('grit_athlete_personal_bests').select('test,value,unit,achieved_on').eq('athlete_id',id));const diamond=/softball|baseball/i.test(athlete?.sport||''),pitcher=/pitcher/i.test(athlete?.position||'');const preferred=diamond?[pitcher?'pitch_velocity':'hitter_velocity','broad_jump','vertical_jump','dash_20_yard','shuttle_5_10_5']:['broad_jump','vertical_jump','dash_20_yard','dash_40_yard','shuttle_5_10_5'];bests=preferred.map(test=>(all||[]).find(row=>row.test===test)).filter(Boolean);}
  value.metrics_snapshot_json=bests||[];
  let result;if(form.dataset.draft)result=await get(db.from('grit_blueprints').update(value).eq('id',form.dataset.draft).eq('athlete_id',id).eq('status','draft').select('id').single());
  else result=await get(db.from('grit_blueprints').insert({...value,athlete_id:id,coach_id:user.id}).select('id').single());
  if(!form.isConnected||form.dataset.athlete!==id)return;
  form.dataset.draft=result.id;form._baseline=value.metrics_snapshot_json;if(publish)await get(db.rpc('grit_publish_blueprint',{target:id}));
  if(form.dataset.athlete===id)status.textContent=publish?'Published to athlete home.':'Draft saved.';
 }catch(e){if(form.dataset.athlete===id)status.textContent=explain(e);}finally{buttons.forEach(b=>b.disabled=false)}}
 listen('blueprint-save','click',()=>save(false));listen('blueprint-publish','click',()=>save(true));
}
function roster() {
  const roster = coached();
  if (!selected || !roster.some(item=>item.id===selected)) selected = roster[0]?.id || '';
  const current = roster.find(item=>item.id===selected);
  const options = roster.map(a=>`<option value="${escape(a.id)}" ${a.id===selected?'selected':''}>${escape(a.display_name)}</option>`).join('');
  return `<section class="feature-heading roster-heading"><div class="eyebrow">ATHLETE PROFILES</div>
    ${heading('Athlete profiles', 'Choose one athlete to review their training identity, goals, and next session.')}
    ${shareButton} ${isCoach() ? '<button type="button" class="secondary" id="roster-blueprint-guide">? Blueprint Guide</button><a class="button secondary" href="#athlete-preview/home">Athlete view</a><button type="button" class="secondary" id="enroll-coach-pin">Set or reset my PIN</button>' : ''}
  </section>
  ${isCoach() ? `<section class="panel athlete-switcher"><div class="row"><label>Choose athlete<select id="roster-athlete"><option value="">Choose an athlete</option>${options}<option value="__new">+ Add athlete</option></select></label>
    <div class="actions profile-hero-actions"><a class="button secondary" id="roster-open-profile" href="#profile" ${current?'':'hidden'}>Preview athlete profile</a><a class="button" id="roster-create-workout" href="#program" ${current?'':'hidden'}>Create workout</a>
    <a class="button secondary" id="roster-open-session" href="#session" ${current?'':'hidden'}>Open live session</a></div></div>
  </section>
  <details class="panel" id="roster-pulse"><summary>Blueprint accountability pulse</summary><p class="field-help">Published targets, this week’s outside days, rank and XP activity streak.</p><div id="roster-pulse-list">Loading…</div></details>
  ${blueprintBuilderMarkup()}
  <section class="panel athlete-profile-card" id="athlete-profile-card"><div class="athlete-profile-hero">
    <div class="athlete-photo-wrap"><img id="athlete-photo-preview" alt="Athlete profile photo" hidden><span id="athlete-photo-placeholder" aria-hidden="true">GRIT</span></div>
    <div><div class="eyebrow">ATHLETE PROFILE</div><h2 id="profile-title">${escape(current?.display_name||'New athlete')}</h2>
      <p id="profile-identity">${escape([current?.sport,current?.position].filter(Boolean).join(' · ') || 'Sport and position')}</p>
      <blockquote id="profile-motto">${escape(current?.grit_motto||'Add a personal GRIT motto.')}</blockquote></div>
  </div><div id="roster-next" class="next-session" hidden></div>
    <section class="assigned-workouts"><div class="row"><div><div class="eyebrow">ATHLETE TRAINING</div><h3>Assigned workouts and programs</h3></div><button type="button" class="secondary" id="roster-create-athlete-workout" ${current?'':'hidden'}>Create or assign workout</button></div><div id="roster-assigned-plans" role="status">Choose an athlete to load saved workouts.</div></section>
    <details class="profile-disclosure coach-homework-disclosure"><summary>Homework · assign or update</summary><section class="coach-homework-manager" aria-labelledby="coach-homework-title"><div class="eyebrow">ATHLETE HOMEWORK</div><h3 id="coach-homework-title">Assign or update homework</h3><p class="field-help">This is the exact assignment you dictate for the athlete each week. It stays separate from their monthly focus. Changes save quietly without sending a push notification.</p>
      <form id="coach-homework-form" data-athlete="${escape(current?.id||'')}">
        <label>Due date<input type="date" name="due_on" value="${today(7)}" required></label>
        <label>Weekly assignment · movement and instructions<textarea name="assignment" maxlength="2000" rows="4" placeholder="Dictate or type the exact homework, including reps, time, or coaching cues." required></textarea></label>
        <div class="actions"><button type="button" class="secondary" id="dictate-coach-homework">Dictate assignment</button><button type="submit" id="save-coach-homework">Save homework</button><button type="button" class="secondary homework-remove-button" id="remove-coach-homework">Remove homework</button><span id="coach-homework-status" role="status" class="field-help"></span></div>
      </form>
    </section></details>
    <details class="profile-disclosure"><summary>Athlete-built workout drafts</summary><section class="coach-athlete-drafts"><div class="eyebrow">ATHLETE-BUILT DRAFTS · COACH VIEW</div><p class="field-help">Personal drafts stay separate from assigned training. Review them here before choosing whether to use anything.</p><div id="coach-athlete-drafts">Choose an athlete to load personal drafts.</div></section></details>
    <details class="profile-disclosure"><summary>Edit profile and development focus</summary><form id="profile-form"><input type="hidden" name="id" value="${escape(current?.id||'')}">
      <div class="program-fields"><label>Display name<input maxlength="100" name="name" required value="${escape(current?.display_name||'')}"></label>
      <label>Sport<input maxlength="100" name="sport" value="${escape(current?.sport||'')}"></label>
      <label>Position or event<input maxlength="100" name="position" value="${escape(current?.position||'')}"></label>
      <label>Personal GRIT motto<input maxlength="180" name="motto" value="${escape(current?.grit_motto||'')}"></label></div>
      <label>Profile photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
      <div class="program-fields"><label>Shared training goals<textarea maxlength="1000" name="goals">${escape(current?.goals||'')}</textarea></label>
      <label>Strengths<textarea maxlength="1000" name="strengths">${escape(current?.strengths||'')}</textarea></label>
      <label>Monthly focus area · muscle group or system<textarea maxlength="1000" name="development_focus">${escape(current?.development_focus||'')}</textarea></label>
      <label>Monthly focus movement or lift<input maxlength="120" name="grit_monthly_focus_movement" value="${escape(current?.grit_monthly_focus_movement||'')}" placeholder="The movement to track month to month"></label></div>
      <div class="actions"><button>Save changes</button><button type="button" class="secondary" id="profile-dictate">Dictate goals</button></div></form></details>
    <details class="profile-disclosure"><summary>GRIT progress notes · shared with athlete and family</summary>
      <section class="coach-paste-progress"><h3>Paste notes from Google Docs</h3><p class="field-help">Paste the note text here to keep it inside GRIT. The original text is saved as a dated entry on the athlete’s profile and shared with linked families.</p>
        <form id="coach-google-notes-form" hidden><label>Note date<input type="date" name="note_date" value="${today()}" required></label>
          <label>Heading<input name="title" maxlength="200" value="GRIT Progress Notes" required></label>
          <label>Paste note text<textarea name="body" maxlength="16000" rows="7" placeholder="Paste the progress note text from Google Docs" required></textarea></label>
          <button type="submit">Save notes to athlete profile</button><p id="coach-google-notes-status" class="field-help" role="status"></p>
        </form>
      </section>
      <section id="coach-imported-progress-notes" hidden><h3>Notes on athlete profile</h3><div id="coach-imported-progress-list"></div></section></details>
    <details class="profile-disclosure"><summary>Coach notes · private</summary><section id="coach-progress-notes" hidden><h3>Coach notes</h3><div id="coach-progress-note-list"></div></section></details>
    <details class="profile-disclosure coach-family-details"><summary>Family access, earlier shared notes, and invoices</summary><section id="coach-family-records" hidden>
      <h3>Family PIN access</h3>
      <p>Create a private link for this athlete. Share it directly so the family can set their four-digit PIN.</p>
      <button type="button" class="secondary" id="issue-family-link">Create or reset family link</button>
      <div id="coach-family-link" hidden>
        <label>Private family link<input type="url" id="family-link-value" readonly></label>
        <button type="button" class="secondary" id="share-family-link">Share family link</button>
      </div>
      <h3>Athlete app access</h3>
      <p>Create a private athlete link so they can set a four-digit PIN and upload their profile photo. No email is sent.</p>
      <button type="button" class="secondary" id="issue-athlete-link">Create or reset athlete link</button>
      <div id="coach-athlete-link" hidden>
        <label>Private athlete link<input type="url" id="athlete-link-value" readonly></label>
        <button type="button" class="secondary" id="share-athlete-link">Share athlete link</button>
      </div>
      <h3>Shared progress notes</h3><div id="coach-family-notes"></div>
      <h3>Session invoices</h3><div id="coach-invoice-list"></div>
      <form id="roster-invoice-form">${invoiceFields()}<button>Save invoice draft</button></form>
    </section></details></section>` : `<section class="panel">${user ? 'Sign in with a family link to open your athlete profile.' : prompt()}
      ${!user ? '<button id="roster-login">Coach sign-in</button>' : ''}</section>`}
  <p class="field-help profile-subhead">Private coaching notes and athlete details stay in this coach-only roster view.</p>`;
}
const calendarMarkup = () => calendarEvents.map((group, index) => {
  const match = coached().find(a => a.display_name.trim().toLowerCase() === group.name.toLowerCase());
  return `<li><strong>${escape(group.name)}</strong><small>${group.appointments.map(when => escape(new Date(when).toLocaleString())).join('<br>')}</small>
    ${match ? `<button type="button" class="secondary" data-calendar-athlete="${index}">Open session</button>` : ''}
    ${group.doc ? `<a href="${escape(group.doc)}" target="_blank" rel="noopener noreferrer">Open coaching document ↗</a>` : ''}</li>`;
}).join('');

// Badges describe coach-selected goals and sport carryover, not guaranteed gains.
function badgeMarkup(text) {
  const badge=badgeMatches(text)[0];
  return badge ? `<span class="unlock-badge">⚡ ${escape(badge.label)} · target</span><small class="unlock-transfer">${escape(badge.translation)}</small>` : '';
}
function exercisePhotosMarkup(exercise) {
 if(exercise.reviewRequired)return '';
 const id=String(exercise.name||'').trim().toLowerCase().replaceAll(' ','-');
 if(!Object.hasOwn(exercisePhotos,id))return '';
 const pair=exercisePhotos[id];
 return `<figure class="exercise-reference"><div>${pair.map((file,index)=>`<img src="./images/exercise-technique/${escape(file)}" alt="${escape(exercise.name)} ${index?'finish':'start'}" loading="lazy">`).join('')}</div><figcaption>Owner-approved exercise reference · follow your coach’s demonstration.</figcaption></figure>`;
}
const howToMarkup = exercise => `<details class="exercise-how-to"><summary>Step-by-step instructions</summary>${exercisePhotosMarkup(exercise)}<ol>${stepsForExercise(exercise).map(step=>`<li>${escape(step)}</li>`).join('')}</ol></details>`;
function compactNoteMarkup(value, label = 'Read note') {
  const text=String(value||'').trim();
  if(!text)return '';
  const firstLine=(text.split(/\r?\n/).find(line=>line.trim())||text).trim().replace(/\s+/g,' ');
  const preview=firstLine.length>96?firstLine.slice(0,93).trimEnd()+'…':firstLine;
  return `<details class="compact-note"><summary><span>${escape(preview)}</span><small>${escape(label)}</small></summary><p>${escape(text)}</p></details>`;
}
const exerciseRows = (items, editableTrainingId = '') => `<ul class="list exercise-row-list">${items.map((item,index) =>
  (item.section && item.section !== items[index-1]?.section ? `<li class="timed-section"><strong>${escape(item.section)}</strong></li>` : '') +

  `<li class="exercise-row"><div><strong>${escape(item.name)}</strong><small>${item.minutes ? escape(item.minutes) + ' min · ' : ''}${escape(item.sets)} sets · ${escape(item.reps)} · ${escape(item.rest)} s rest</small>
  ${item.cue ? `<small>${escape(item.cue)}</small>` : ''}${item.progressionNote ? `<small>${escape(item.progressionNote)}</small>` : ''}${badgeMarkup([item.name,item.section,item.cue].filter(Boolean).join(' '))}${howToMarkup(item)}${editableTrainingId?`<button class="secondary remove-assigned-movement" type="button" data-remove-assigned-movement data-training-id="${escape(editableTrainingId)}" data-step="${index}" ${items.length<=1?'disabled':''}>Remove movement</button>`:''}</div></li>`
).join('')}</ul>`;
function compactWorkoutMarkup(title, meta, exercises, className='compact-workout', briefText='') {
  const items=Array.isArray(exercises)?exercises:[];
  return `<details class="${className}"><summary><strong>${escape(title)}</strong><small>${escape(meta)} · ${items.length} movement${items.length===1?'':'s'} · Open workout</small></summary>${compactNoteMarkup(briefText,'Workout brief')}${exerciseRows(items)}</details>`;
}
const planRows = (items, allowFullscreen = false, allowDelete = false) => items.map((item, index) => {
  const exercises=Array.isArray(item.exercises)?item.exercises:[];
  return `<details class="assigned-workout" name="assigned-sessions"><summary><span><strong>${escape(item.scheduled_on)} · ${escape(item.title)}</strong>
    <small>${exercises.length} movement${exercises.length===1?'':'s'} · Open workout</small></span></summary>
    <div class="assigned-workout-content">${compactNoteMarkup(item.brief_text,'Workout brief')}${exerciseRows(exercises,allowDelete?item.id:'')}
    ${allowFullscreen && Array.isArray(item.exercises) && item.exercises.length ? `<button type="button" data-open-assigned="${index}">Open fullscreen workout</button>` : ''}
    ${allowDelete ? `<button class="secondary remove-assigned-workout" type="button" data-remove-training="${escape(item.id)}" data-training-title="${escape(item.title)}">Remove this workout</button>` : ''}</div></details>`;
}).join('');
const programRequestTypes = {
  offseason:'Off-season program · 4–12 weeks',
  inseason:'In-season program · 4–12 weeks',
  injury_prevention:'Injury-prevention program · 4–12 weeks',
  sport_specific:'Sport-specific program · 4–12 weeks',
};
function trainingProgramCards() {
  return `<section class="training-program-preview" aria-label="Program options coming soon">
    <div class="eyebrow">PROGRAM PATHWAYS · COMING SOON</div>
    <div class="training-program-grid">${[
      ['4–12 week off-season','Build a progressive foundation between seasons.'],
      ['In-season','Support sport participation, workload and recovery.'],
      ['Injury prevention','Build capacity for the demands of your sport.'],
      ['Sport-specific','Develop qualities for your sport and position.'],
    ].map(([title,description])=>`<article class="training-program-card"><span class="eyebrow">COMING SOON</span><h3>${title}</h3><p>${description}</p></article>`).join('')}</div>
  </section>`;
}
function coreGauntletMarkup() {
  const movements=[
    ['Forearm plank · 20 seconds','Hold a strong line from shoulders through heels; breathe steadily.'],
    ['Heel taps · 10 per side','Keep ribs settled; tap each heel without letting the lower back arch.'],
    ['Flutter kicks · 30 seconds','Keep the range small and controlled; stop if the back lifts.'],
    ['Russian twists · 12 total','Rotate through the trunk with feet supported; keep the movement smooth.'],
    ['Hollow body hold · 45 seconds','Brace gently and hold only the lever length you can control.'],
    ['Candlesticks · 5 controlled reps','Roll up and lower slowly only through a pain-free, coach-approved range.'],
  ];
  return `<details class="panel core-gauntlet"><summary><span><span class="eyebrow">COACH-LED READINESS CHECK</span><strong>The Core Gauntlet</strong></span><span class="disclosure-hint">Open / close</span></summary>
    <div class="core-gauntlet-content"><p>Six controlled movements in sequence, with no planned break between movements. The coach chooses a suitable dose and variation, and observes breathing, trunk control and comfort throughout.</p>
    <ol>${movements.map(([name,cue])=>`<li><strong>${escape(name)}</strong><span>${escape(cue)}</span></li>`).join('')}</ol>
    <p class="field-help">Use this as one coaching checkpoint before progressing toward heavier or more complex training. It is not a medical test and cannot assess growth plates or certify readiness on its own. Progression still depends on individual development, sound movement, supervision and recovery.</p></div></details>`;
}
function challengesView(readOnlyPreview=false) {
  const challengeRoster=isCoach()?coached():profiles;
  const current=challengeRoster.find(profile=>profile.id===selected)||challengeRoster[0]||null;
  const athletePicker=!readOnlyPreview&&challengeRoster.length>1?`<label class="challenge-athlete-picker">Athlete<select id="challenges-athlete-select">${challengeRoster.map(profile=>`<option value="${escape(profile.id)}" ${profile.id===current?.id?'selected':''}>${escape(profile.display_name)}</option>`).join('')}</select></label>`:'';
  const runMode=isCoach()?'studio':isAthlete()?'athlete':'preview';
  const runPreview=readOnlyPreview||isFamily()||!user;
  return `<section class="feature-heading challenges-hero"><div class="eyebrow">THE GRIT STANDARD</div><h1 class="page-title">Challenges <em>&amp; Leaders</em></h1><p>Put the work on display. Build a standard. Earn the next level.</p>${athletePicker}</section>
    ${current?`<section class="panel blueprint-leaderboard"><div class="eyebrow">AGE-FAIR · SAME COACH ROSTER</div><h2>Blueprint leaderboards</h2><p>Only athletes with a published age division appear. Results compare the same test and unit.</p><div class="actions"><button type="button" data-board-mode="effort" aria-pressed="true">Effort &amp; Streak</button><button type="button" class="secondary" data-board-mode="performance" aria-pressed="false">Performance PRs</button></div><label id="blueprint-metric-choice" hidden>Test<select id="blueprint-board-metric"><option value="pitch_velocity">Pitch velocity</option><option value="broad_jump">Broad jump</option><option value="hitter_velocity">Hitter velocity</option><option value="shuttle_5_10_5">5-10-5 shuttle</option><option value="dash_20_yard">20-yard dash</option><option value="dash_40_yard">40-yard dash</option><option value="vertical_jump">Vertical jump</option></select></label><p id="blueprint-board-division"></p><ol id="blueprint-board-list" aria-live="polite"><li>Loading…</li></ol></section>`:''}
    <section class="panel grit-leaderboard-panel challenges-score-panel"><div class="eyebrow">GRIT SCORE · THIS WEEK</div><div class="challenges-score-heading"><h2>How are you showing up?</h2><span class="challenges-score-badge"><small>YOUR SCORE</small><strong id="challenges-own-score">—</strong></span></div><p>Your session effort and focus, tracked over the last seven days.</p><div id="challenges-score-leaderboard">${current?'Loading the weekly leaderboard…':'Sign in to see GRIT scores.'}</div></section>
    ${gritRunPanel(runMode,runPreview)}
    <section class="challenges-gauntlets"><div class="eyebrow">EARN YOUR NEXT STANDARD</div><h2>Gauntlets</h2><p>Complete the sequence with control. Your coach can scale the work to the athlete.</p>${coreGauntletMarkup()}
      <article class="panel grit-gauntlet-coming"><span class="eyebrow">IN DEVELOPMENT</span><h3>The GRIT Gauntlet</h3><p>A second challenge built around sustained effort, focus, and getting back to the work when it gets hard. The movement sequence and standards will be posted when they’re set.</p></article></section>`;
}
function trainingRequestPanel(readOnlyPreview=false) {
  const canRequest=Boolean(user&&!isCoach()&&profiles.length);
  const athleteField=canRequest&&profiles.length>1
    ? `<label>Athlete<select name="athlete_id" required>${profiles.map((item,index)=>`<option value="${escape(item.id)}" ${index===0?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label>`
    : canRequest ? `<input type="hidden" name="athlete_id" value="${escape(profiles[0].id)}">` : '';
  return `<details class="panel program-request-panel training-request-disclosure"><summary><span><span class="eyebrow">COACH-LED TRAINING</span><strong>Request a 4–12 week training program</strong></span><span class="disclosure-hint">Open request</span></summary>
    <div class="training-request-content"><p>This request is for a multi-week program. Your coach assigns regular session workouts and will shape a program around your sport, season, goals and current workload.</p>
    ${canRequest?`<details class="training-request-compose"><summary>Send a new request</summary><form id="training-request-form" class="program-fields">
      ${athleteField}
      <label>What kind of program would you like?<select name="request_type" required>${Object.entries(programRequestTypes).map(([key,label])=>`<option value="${key}">${escape(label)}</option>`).join('')}</select></label>
      <label>What should your coach know?<textarea name="request_notes" maxlength="1000" placeholder="Share your goal, sport or timing. Avoid detailed medical information; tell your coach directly about pain or an injury."></textarea></label>
      <button type="submit">Send GRIT Training Request</button><p id="training-request-status" class="field-help" role="status">Your coach will review this request.</p>
    </form></details><details class="training-request-history-disclosure"><summary>Previous requests</summary><div id="training-request-history" class="training-request-history" aria-live="polite"></div></details>`
    : readOnlyPreview ? `<details class="training-request-compose"><summary>Send a new request</summary><div class="program-fields preview-disabled-fields" aria-label="Training request form preview">
      <label>What kind of program would you like?<select disabled>${Object.entries(programRequestTypes).map(([key,label],index)=>`<option value="${key}" ${index===0?'selected':''}>${escape(label)}</option>`).join('')}</select></label>
      <label>What should your coach know?<textarea disabled placeholder="Share your goal, sport or timing."></textarea></label>
      <button type="button" disabled>GRIT Training Request</button><p class="field-help">Athletes and families can submit this request after they sign in.</p></div></details>`
    : `<div class="request-signin-note">${user?'Your athlete profile is not linked yet. Ask your coach to set up access.':'Sign in with your athlete or family link to send a request.'}</div>`}
    </div></details>`;
}
function gritRunPanel(mode='athlete',readOnlyPreview=false) {
  const coach=isCoach(), athlete=profiles.find(item=>item.id===selected)||profiles[0];
  const canRun=!readOnlyPreview&&(coach||isAthlete());
  const athletePicker=coach&&mode==='studio'?`<label>Athlete<select id="grit-run-athlete" required>${athletes()}</select></label>`:'';
  const athleteLabel=mode==='session'?'<p id="grit-run-athlete-label" class="grit-run-athlete-label">Choose an athlete in the session score panel.</p>':
    athlete?`<p id="grit-run-athlete-label" class="grit-run-athlete-label">${escape(athlete.display_name)} · ${escape([athlete.sport,athlete.position].filter(Boolean).join(' · '))}</p>`:'<p id="grit-run-athlete-label" class="grit-run-athlete-label">Select an athlete to record a run.</p>';
  const controls=canRun?`<div class="grit-run-control-content"><div class="grit-run-settings">${athletePicker}<label>Drill name<input id="grit-run-name" maxlength="100" value="GRIT Run" required></label>
      <label>Run length<select id="grit-run-duration"><option value="30">30 seconds</option><option value="45">45 seconds</option><option value="60">60 seconds</option></select></label></div>
      ${mode==='session'?athleteLabel:''}<div class="grit-run-clock-wrap"><output id="grit-run-readout" class="grit-run-readout" aria-live="off">00:30</output><span id="grit-run-state">READY</span></div>
      <div class="actions grit-run-actions"><button id="grit-run-start" type="button">Start GRIT Run</button><button id="grit-run-stop" type="button" class="secondary" disabled>Stop + record</button></div>
      <p id="grit-run-result" class="field-help" role="status">Start when the athlete is ready. Stopping early still saves the attempt.</p></div>`:
    `<div class="grit-run-read-only">${athleteLabel}<p>Coach-led runs and official times appear on this leaderboard.</p></div>`;
  return `<section class="panel grit-run-panel" id="grit-run-panel" data-mode="${mode}" data-coach="${escape(coach?user?.id:athlete?.coach_id||'')}">
    <div class="grit-run-heading"><div><div class="eyebrow">GRIT RUN</div><h2>Make the next move count.</h2></div><span class="grit-run-mark" aria-hidden="true">RUN</span></div>
    ${controls}<div class="grit-run-leaderboard"><div class="row"><div><div class="eyebrow">LEADERBOARD</div><h3 id="grit-run-leaderboard-title">GRIT Run · 30 seconds</h3></div></div>
      <ol id="grit-run-leaderboard" aria-live="polite"><li>Loading best completed runs…</li></ol></div>
    <p class="field-help">GRIT Run: work through an agility pattern, then sprint the sled out and back through the middle of the new K-Built building. Yell “GRIT RUN!” as you go. Keep the sled controlled on the return. Times rank by drill and duration.</p>
  </section>`;
}
function trainingFrameworkBanner() {
  return `<details class="training-framework-dropdown"><summary>THE GRIT FRAMEWORK</summary><p>GRIT is the discipline to keep moving when motivation fades: stay hungry, curious, and purposeful while respecting the process. What you practice in sport carries into how you show up for life, your family, your community, and yourself.</p></details>`;
}
function athleteTraining(readOnlyPreview=false) {
  const goalHref = goal => `${readOnlyPreview?'#athlete-preview/potential/':'#potential/'}${goal}`;
  const athlete=profiles.find(profile=>profile.id===selected)||(isAthlete()?profiles[0]:null);
  const sportKey=athlete?.sport&&Object.hasOwn(sportAnatomy,String(athlete.sport).toLowerCase())?String(athlete.sport).toLowerCase():'';
  const position=String(athlete?.position||'').trim();
  const movementKey=/pitch|pitcher/i.test(position)?'pitching':/hit|batter/i.test(position)?'hitting':/catch/i.test(position)?'catching':/field/i.test(position)?'fielding':'';
  const focus=String(athlete?.development_focus||'').trim();
  const focusMovement=String(athlete?.grit_monthly_focus_movement||'').trim();
  const focusMuscle=Object.entries({hamstrings:/hamstring/i,glutes:/glute/i,quads:/quad/i,calves:/calf|calves|gastroc|soleus/i,lats:/\blats?\b|latissimus/i,core:/core|abdominal|\babs\b/i,hipflexors:/hip flexor/i,lowback:/low back|lumbar/i}).find(([,pattern])=>pattern.test(focus))?.[0]||'';
  const anatomyHref=`${readOnlyPreview?'#athlete-preview/anatomy':'#anatomy'}${sportKey?`/${sportKey}${movementKey?`/${movementKey}`:''}${focusMuscle?`/${focusMuscle}`:''}`:''}`;
  const focusStrip=athlete?`<section class="training-athlete-focus" aria-label="Athlete monthly training focus"><div class="training-athlete-focus-main"><span class="eyebrow">${escape(athlete.display_name)} · MONTHLY GRIT FOCUS</span><h2>${escape(focus||'Your focus area will appear here')}</h2><p class="training-focus-movement"><span>Movement to develop</span><strong>${escape(focusMovement||'Your coach will choose a lift or movement to track.')}</strong></p></div><div class="training-athlete-focus-links">${sportKey?`<a href="${anatomyHref}">${escape(sportAnatomy[sportKey].title)}${position?` · ${escape(position)}`:''}<span aria-hidden="true">↗</span></a>`:`<span>${escape([athlete.sport,position].filter(Boolean).join(' · ')||'Sport and position not set')}</span>`}${focusMuscle?`<a href="${anatomyHref}">${escape(focusMuscle==='lowback'?'Low back':focusMuscle==='hipflexors'?'Hip flexors':focusMuscle[0].toUpperCase()+focusMuscle.slice(1))} <span aria-hidden="true">↗</span></a>`:`<a href="${anatomyHref}">Explore sport anatomy <span aria-hidden="true">↗</span></a>`}</div></section>`:'';
  return `${focusStrip}<section id="homework" class="athlete-homework-panel" aria-labelledby="athlete-homework-title"><div class="eyebrow">YOUR NEXT STEP</div>
      <div class="athlete-homework-heading"><h2 id="athlete-homework-title">Homework</h2><span id="athlete-homework-status" class="homework-status">Loading…</span></div>
      <div id="athlete-homework-content" class="athlete-homework-content"><p>Loading your assigned work…</p></div>
    </section>
    ${trainingFrameworkBanner()}
    <section id="athlete-session-self-score" class="panel athlete-session-self-score" aria-live="polite">${readOnlyPreview?'After a session, athletes can rate themselves and compare with their coach’s score.':'Loading your latest session score…'}</section>
    <section class="training-paradox" aria-labelledby="training-paradox-title">
      <header class="training-paradox-heading"><h2 id="training-paradox-title">The Paradox of Talent</h2><span>How hungry are you?</span></header>
      <p class="training-paradox-detail">The paradox of talent is understanding that in many larger areas, you don’t find better or more talented athletes; you find ten times as many. They may be a little less polished than you, but they’re ten times as hungry. They see one another and compete every day, and that drives them. Talent isn’t the point. It’s about hunger. GRIT seeks to recreate and instill that hunger in you—not only in sports, but in life, for your family, your community, and yourself, so you can reach your highest potential and then go beyond. <strong>Be bold. Be you. Be hungry.</strong></p>
    </section>
    <section class="training-goal-quicklinks" aria-labelledby="training-goals-heading"><div><div class="eyebrow">CHOOSE A PATHWAY</div><h2 id="training-goals-heading">What do you want to develop?</h2><p>Choose a starting point. Turn the spark into discipline through consistent work.</p></div>
      <div class="training-goal-prompts">${athleteGoalPrompts.map(([goal,label])=>`<a href="${goalHref(goal)}">${label}<span aria-hidden="true">→</span></a>`).join('')}</div>
    </section>
    ${coreGauntletMarkup()}${trainingProgramCards()}${trainingRequestPanel(readOnlyPreview)}`;
}
function homeworkAssignmentText(options,selectedOption=0) {
  const items=(Array.isArray(options)?options:[]).map(option=>typeof option==='string'?{movement:option}:option&&typeof option==='object'?option:{});
  if(!items.length)return '';
  const selected=items[Math.max(0,Math.min(items.length-1,(Number(selectedOption)||1)-1))];
  const movements=[...new Set(items.map(item=>String(item.movement||item.exercise||'').trim()).filter(Boolean))];
  const movement=movements.length===1?movements[0]:String(selected.movement||selected.exercise||selected.reps||'').trim();
  let details=String(selected.instructions||selected.assignment||'').trim();
  if(!details&&selected.reps&&String(selected.reps).trim()!==movement)details=String(selected.reps).trim();
  if(!details&&items.length>1&&movements.length===1){
    const doses=items.map(item=>[item.sets?`${item.sets} sets`:null,item.reps&&String(item.reps).trim()!==movement?String(item.reps).trim():null].filter(Boolean).join(' × ')).filter(Boolean);
    if(doses.length>1&&new Set(doses).size>1)details=`Previous volume choices: ${doses.join(' · ')}`;
  }
  return [movement,details].filter(Boolean).join('\n');
}
async function loadAthleteHomework(athleteId,targetId='athlete-homework-content',statusId='athlete-homework-status') {
  const target=$(targetId),status=$(statusId);
  if(!target||!athleteId)return;
  target.dataset.athlete=athleteId;
  if(status)status.textContent='Loading…';
  target.innerHTML='<p>Loading your assigned work…</p>';
  try {
    const rows=await get(db.from('grit_homework_assignments')
      .select('id,due_on,options,assigned_at,selected_option,homework_agreed')
      .eq('athlete_id',athleteId).order('assigned_at',{ascending:false}).limit(1));
    if(!target.isConnected||target.dataset.athlete!==athleteId)return;
    const row=rows[0];
    if(!row){target.innerHTML='<p>No homework assigned right now.</p>';if(status)status.textContent='';return;}
    const options=Array.isArray(row.options)?row.options:[];
    const due=row.due_on?new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(new Date(`${row.due_on}T12:00:00Z`)):'This week';
    const assignment=homeworkAssignmentText(options,row.selected_option);
    if(status)status.textContent=row.homework_agreed?'Agreed in session':`Due ${due}`;
    target.innerHTML=assignment?`<article class="homework-assignment"><span class="eyebrow">THIS WEEK’S ASSIGNMENT</span><p>${escape(assignment).replaceAll('\n','<br>')}</p></article>`:'<p>No homework assigned right now.</p>';
  } catch(error) {
    if(target.isConnected&&target.dataset.athlete===athleteId){target.innerHTML=`<p>Homework could not be loaded. ${escape(explain(error))}</p>`;if(status)status.textContent='Unavailable';}
  }
}
async function loadAthleteSessionSelfScore(athleteId,target) {
  if(!target||!athleteId||!isAthlete())return;
  target.dataset.athlete=athleteId;
  if(!target.dataset.selfScoreBound){
    target.addEventListener('submit',async event=>{
      const form=event.target;
      if(!form.matches('#athlete-session-self-score-form'))return;
      event.preventDefault();
      const id=target.dataset.athlete,account=user?.id,button=form.querySelector('button[type="submit"]');
      const value=Number(form.elements.self_score.value);
      if(!Number.isInteger(value)||value<0||value>1000){announce('Enter a whole score from 0 to 1000. Scores above 50 count as extra credit.');return;}
      if(!isAthlete()||!profiles.some(profile=>profile.id===id)){announce('Open your own athlete training page to save this reflection.');return;}
      if(button)button.disabled=true;
      try{
        await get(db.from('grit_session_self_scores').upsert({session_id:form.dataset.sessionId,athlete_id:id,self_score:value},{onConflict:'session_id'}).select('session_id').single());
        if(account!==user?.id||!target.isConnected||target.dataset.athlete!==id)return;
        await loadAthleteSessionSelfScore(id,target);
      }catch(error){if(target.isConnected&&target.dataset.athlete===id){const status=$('athlete-self-score-status');if(status)status.textContent='Your score could not be saved. '+explain(error);}}
      finally{if(button?.isConnected)button.disabled=false;}
    });
    target.dataset.selfScoreBound='true';
  }
  target.innerHTML='<p>Loading your latest session score…</p>';
  try{
    const rows=await get(db.from('grit_session_logs').select('id,logged_at,score_total').eq('athlete_id',athleteId).order('logged_at',{ascending:false}).limit(1));
    if(!target.isConnected||target.dataset.athlete!==athleteId)return;
    const latest=rows?.[0];
    if(!latest){target.innerHTML='<div class="eyebrow">SESSION SELF-SCORE</div><h2>Rate your session</h2><p>Your coach will save the session score first. Then you can make your own estimate and compare.</p>';return;}
    const rating=await get(db.from('grit_session_self_scores').select('self_score,submitted_at').eq('session_id',latest.id).eq('athlete_id',athleteId).maybeSingle());
    if(!target.isConnected||target.dataset.athlete!==athleteId)return;
    const coachScore=Number(latest.score_total);
    if(rating){
      const ownScore=Number(rating.self_score),gap=ownScore-coachScore;
      const compare=gap===0?'Your score matched your coach’s score.':`Your score was ${Math.abs(gap)} point${Math.abs(gap)===1?'':'s'} ${gap>0?'higher':'lower'} than your coach’s.`;
      target.innerHTML=`<div class="eyebrow">SESSION SELF-SCORE · ${escape(fmt(latest.logged_at))}</div><h2>Your view and your coach’s view</h2><div class="self-score-comparison"><div><span class="eyebrow">YOU</span><strong>${ownScore}<small> / 50</small></strong></div><div class="self-score-divider" aria-hidden="true">↔</div><div><span class="eyebrow">COACH</span><strong>${coachScore}<small> / 50</small></strong></div></div><p class="field-help">${escape(compare)} Use the difference to talk about what you noticed.</p><button type="button" class="secondary" data-self-score-edit>Update my score</button>`;
      target.querySelector('[data-self-score-edit]')?.addEventListener('click',()=>renderScoreForm(target,latest.id,ownScore));
      return;
    }
    renderScoreForm(target,latest.id,null,latest.logged_at);
  }catch(error){if(target.isConnected&&target.dataset.athlete===athleteId)target.innerHTML=`<p>Your session score could not be loaded. ${escape(explain(error))}</p>`;}
}
function renderScoreForm(target,sessionId,currentScore=null,loggedAt=''){
  target.innerHTML=`<div class="eyebrow">SESSION SELF-SCORE${loggedAt?' · '+escape(fmt(loggedAt)):''}</div><h2>What score do you think you earned?</h2><p>Give yourself an honest score before comparing. Fifty is the session target; anything higher is extra credit.</p><form id="athlete-session-self-score-form" data-session-id="${escape(sessionId)}"><label>My score (50-point target)<input name="self_score" type="number" min="0" max="1000" step="1" required value="${currentScore??''}" placeholder="Enter a score"></label><button type="submit">Compare my score</button><p id="athlete-self-score-status" class="field-help" role="status">Your rating is private to you and your coach.</p></form>`;
}

async function loadCoachAthleteDrafts(target, athleteId) {
  if (!target || !athleteId || !isCoach() || !coached().some(item=>item.id===athleteId)) return;
  target.dataset.athlete=athleteId;
  target.innerHTML='<p>Loading athlete-built drafts…</p>';
  try {
    const rows=await get(db.from('grit_athlete_workout_drafts').select('id,scheduled_on,title,exercises,created_at')
      .eq('athlete_id',athleteId).order('created_at',{ascending:false}).limit(50));
    if (!target.isConnected || target.dataset.athlete!==athleteId || !isCoach()) return;
    target.innerHTML=rows.length?rows.map(item=>`<details class="athlete-self-saved-card"><summary>${escape(item.scheduled_on)} · ${escape(item.title)}</summary>${exerciseRows(Array.isArray(item.exercises)?item.exercises:[])}</details>`).join(''):'<p>No personal workout drafts yet.</p>';
  } catch(error) { if(target.isConnected&&target.dataset.athlete===athleteId) target.textContent='Athlete-built drafts could not be loaded. '+explain(error); }
}
async function loadOwnTrainingRequests() {
  const target=$('training-request-history');
  if(!target||!user||isCoach())return;
  const account=user.id;
  target.textContent='Loading your requests…';
  try {
    const rows=await get(db.from('grit_program_requests').select('id,athlete_id,request_type,request_notes,status,coach_response,submitted_at')
      .eq('submitted_by',account).order('submitted_at',{ascending:false}).limit(10));
    if(!target.isConnected||user?.id!==account)return;
    const names=new Map(profiles.map(profile=>[profile.id,profile.display_name]));
    target.innerHTML=rows.length?`<h3>Your requests</h3><ul class="request-history-list">${rows.map(row=>`<li>
      <div class="row"><strong>${escape(programRequestTypes[row.request_type]||'Training request')}</strong><span class="request-status">${escape(row.status.replace('_',' '))}</span></div>
      ${profiles.length>1?`<small>${escape(names.get(row.athlete_id)||'Athlete')}</small>`:''}
      ${row.request_notes?`<p>${escape(row.request_notes)}</p>`:''}${row.coach_response?`<p><strong>Coach:</strong> ${escape(row.coach_response)}</p>`:''}</li>`).join('')}</ul>`:'<p>You have not sent a training request yet.</p>';
  } catch(error) { if(target.isConnected&&user?.id===account)target.textContent='Training requests are unavailable. '+explain(error); }
}
function bindTrainingRequests() {
  if(!user||isCoach()||!profiles.length)return;
  void loadOwnTrainingRequests();
  formAction('training-request-form',async(data,form)=>{
    if(!user||isCoach())throw new Error('Sign in with your athlete or family link to request GRIT Training.');
    const athleteId=String(data.athlete_id||profiles[0]?.id||'');
    if(!profiles.some(profile=>profile.id===athleteId))throw new Error('Choose an athlete linked to your account.');
    if(!Object.hasOwn(programRequestTypes,data.request_type))throw new Error('Choose a request type.');
    const requestor=user.id, role=isAthlete()?'athlete':'family';
    await get(db.from('grit_program_requests').insert({athlete_id:athleteId,submitted_by:requestor,submitted_by_role:role,
      request_type:data.request_type,request_notes:String(data.request_notes||'').trim()||null}).select('id').single());
    if(!form.isConnected||user?.id!==requestor)return;
    form.reset();
    const athleteSelect=form.elements.athlete_id;
    if(athleteSelect)athleteSelect.value=athleteId;
    const status=$('training-request-status');if(status)status.textContent='Request sent. Your coach can now review it.';
    await loadOwnTrainingRequests();
  },message=>{const status=$('training-request-status');if(status)status.textContent=message;});
}
async function loadCoachProgramRequests() {
  const target=$('coach-program-request-list');
  if(!target||!isCoach())return;
  const coach=user?.id;
  target.textContent='Loading training requests…';
  try {
    const rows=await get(db.from('grit_program_requests').select('id,athlete_id,submitted_by_role,request_type,request_notes,status,coach_response,submitted_at')
      .in('status',['pending','in_progress']).order('submitted_at').limit(50));
    if(!target.isConnected||coach!==user?.id||!isCoach())return;
    const athletesById=new Map(coached().map(profile=>[profile.id,profile]));
    const visible=rows.filter(row=>athletesById.has(row.athlete_id));
    target.innerHTML=visible.length?visible.map(row=>{
      const athlete=athletesById.get(row.athlete_id);
      return `<article class="program-request-review" data-program-request="${escape(row.id)}">
        <div class="eyebrow">${escape(athlete.display_name)} · ${escape(row.submitted_by_role)} · ${escape(fmt(row.submitted_at))}</div>
        <h3>${escape(programRequestTypes[row.request_type]||'Training request')}</h3>
        ${row.request_notes?`<p>${escape(row.request_notes)}</p>`:'<p>No extra notes.</p>'}
        ${row.coach_response?`<p><strong>Your note:</strong> ${escape(row.coach_response)}</p>`:''}
        <label>Reply or next step<textarea data-request-response maxlength="600" placeholder="Optional note for the athlete or family">${escape(row.coach_response||'')}</textarea></label>
        <div class="actions"><button type="button" data-request-action="in_progress" data-id="${escape(row.id)}" data-athlete="${escape(row.athlete_id)}">Mark in progress</button>
        <button type="button" class="secondary" data-request-action="complete" data-id="${escape(row.id)}">Complete request</button>
        <button type="button" class="secondary" data-request-athlete="${escape(row.athlete_id)}">Open profile</button></div></article>`;
    }).join(''):'<p>No open training requests.</p>';
    target.onclick=async event=>{
      const open=event.target.closest('[data-request-athlete]');
      if(open){selected=open.dataset.requestAthlete;location.hash='#roster';return;}
      const button=event.target.closest('[data-request-action]');
      if(!button||!isCoach()||coach!==user?.id)return;
      const card=button.closest('[data-program-request]'), response=card?.querySelector('[data-request-response]')?.value.trim()||'';
      button.disabled=true;
      try {
        await get(db.from('grit_program_requests').update({status:button.dataset.requestAction,coach_response:response||null,reviewed_at:new Date().toISOString()})
          .eq('id',button.dataset.id).select('id').single());
        announce(button.dataset.requestAction==='complete'?'Training request marked complete.':'Training request marked in progress.');
        await loadCoachProgramRequests();
      } catch(error) {button.disabled=false;announce(explain(error));}
    };
  } catch(error) { if(target.isConnected&&coach===user?.id)target.textContent='Training requests could not be loaded. '+explain(error); }
}
const programPhaseNames={offseason:'Off-season',inseason:'In-season',injury_prevention:'Injury prevention',sport_specific:'Sport-specific'};
async function loadCoachProgramTemplates() {
  const list=$('program-template-list'),select=$('program-template-select');
  if(!list||!select||!isCoach())return;
  const coach=user?.id;
  list.textContent='Loading private templates…';
  try {
    const rows=await get(db.from('grit_program_templates').select('id,template_name,program_phase,sport,focus,weeks,sessions_per_week,plan,created_at').eq('sessions_per_week',1)
      .order('created_at',{ascending:false}).limit(40));
    if(!list.isConnected||coach!==user?.id||!isCoach())return;
    programTemplateRows=rows;
    select.innerHTML='<option value="">Choose a saved template</option>'+rows.map(row=>`<option value="${escape(row.id)}">${escape(row.template_name)} · ${row.weeks} weeks</option>`).join('');
    list.innerHTML=rows.length?rows.map(row=>`<article class="program-template-card" data-program-template="${escape(row.id)}">
      <div><div class="eyebrow">${escape(programPhaseNames[row.program_phase]||'Training block')} · ${row.weeks} WEEKS · ${row.sessions_per_week} SESSIONS / WEEK</div>
        <h3>${escape(row.template_name)}</h3><p>${escape(row.sport)} · ${escape(workoutFocus[row.focus]||row.focus)}</p></div>
      <button class="secondary" type="button" data-remove-program-template="${escape(row.id)}">Remove template</button></article>`).join(''):'<p>No saved templates yet. Generate a 4–8 week plan, review it, and save it here.</p>';
    list.onclick=async event=>{
      const button=event.target.closest('[data-remove-program-template]');
      if(!button||!isCoach()||coach!==user?.id)return;
      button.disabled=true;
      try {
        await get(db.from('grit_program_templates').delete().eq('id',button.dataset.removeProgramTemplate).select('id').single());
        announce('Reusable template removed.');
        await loadCoachProgramTemplates();
      } catch(error) {button.disabled=false;announce(explain(error));}
    };
  } catch(error) { if(list.isConnected&&coach===user?.id)list.textContent='Saved templates are unavailable. '+explain(error); }
}
function program() {
  if (!isCoach()) return athleteTraining();
  return `<section class="feature-heading"><div class="eyebrow">GRIT PERFORMANCE</div>
    ${heading('GRIT Training', 'One athlete. One focus. One clear session plan.')}<div class="actions"><a class="button" href="./athlete-app-preview/builder/">Open image workout builder →</a></div><p class="field-help">Builder preview: plans save on this browser and are not assigned to athletes.</p></section>
  ${lastSavedPlan ? `<section class="panel plan-save-confirmation"><div class="eyebrow">SAVED TO ATHLETE TRAINING</div><h2>${lastSavedPlan.count} workout${lastSavedPlan.count===1?'':'s'} saved for ${escape(lastSavedPlan.name)}.</h2><a class="button secondary" href="#roster">Open athlete profile →</a></section>` : ''}
  <section class="training-studio-hero"><div><div class="eyebrow">COACH WORKOUT STUDIO</div><h2>Build a session for this athlete, today.</h2><p>Start with the athlete, sport and movement goal. GRIT shapes a warm-up, focused work, athletic movement and a simple finisher. Check the injury and workload notes, then review and assign.</p></div><span class="training-studio-mark">THE<br>GRIT<span>.</span></span></section>
  ${trainingFrameworkBanner()}
  <details class="training-more-tools"><summary><span><span class="eyebrow">PROGRAM LIBRARY</span><strong>Open saved 4–8 week templates</strong></span><span>Optional</span></summary><div class="training-more-actions">
    <button type="button" class="training-path" data-training-path="templates"><strong>Load a saved program</strong><small>Choose an athlete and start date, then review the copied sessions.</small></button>
  </div>
  <section class="panel training-path-panel program-template-studio" id="program-template-studio" hidden>
    <div class="eyebrow">GRIT PROGRAM STUDIO</div><h2>Reusable 4–8 week templates</h2>
    <p>Templates are private to your coach account. Build a 4–8 week block, then load a copy for an athlete, adjust the start date, review every session, and print or assign it to their training page.</p>
    <form id="program-template-apply-form" class="program-fields">
      <label>Saved template<select id="program-template-select" name="template" required><option value="">Loading saved templates…</option></select></label>
      <label>Athlete<select name="athlete" required>${athletes()}</select></label>
      <label>First session date<input name="start" type="date" value="${today()}" required></label>
      <button type="submit">Open template for this athlete</button>
    </form>
    <div id="program-template-list" class="program-template-list" aria-live="polite"><p>Loading private templates…</p></div>
  </section>
  <section class="coach-builder-shell" id="custom-builder" hidden><header class="coach-builder-heading"><div><div class="eyebrow">COACH WORKOUT STUDIO</div><h2>Build the session</h2><p>Choose the pieces that fit this athlete today. Leave any movement area blank, then review the flow as one plan.</p></div><span class="coach-builder-mark" aria-hidden="true">THE<br>GRIT<span>.</span></span></header>
  <form id="custom-workout-form" class="coach-builder-form"><div class="coach-builder-settings">
      <label>Athlete<select name="athlete" required>${athletes()}</select></label>
      <label>Workout date<input name="scheduled_on" type="date" value="${today()}" required></label>
      <label>Workout title<input name="title" maxlength="120" value="Custom GRIT workout" required></label>
    </div>
      <div class="builder-movement-intro"><span class="eyebrow">BUILD YOUR FLOW</span><span>Pick any combination. One or more movements is enough to start a draft.</span></div><div class="builder-movement-grid">
        ${customBuilderSlot('stretch','Stretch & prep','Mobility first',item=>item.vaultCategory==='Dynamic Stretch')}
        ${customBuilderSlot('core','Core','Brace and transfer force',item=>item.vaultCategory==='Core'||item.category==='Core and stability')}
        ${customBuilderSlot('main_lift','Focus · Main lift','Build the priority',item=>['Main Lift','Single-leg strength','Upper-body strength','Rotational power','Sport-specific athleticism'].includes(item.vaultCategory||item.category))}
        ${customBuilderSlot('agility','Agility','Brake, plant and redirect',item=>item.vaultCategory==='Agility'&&item.dose!=='speed')}
        ${customBuilderSlot('speed','Speed','First step and acceleration',item=>item.category==='Speed and agility'&&item.dose==='speed')}
      </div>
      <div class="coach-builder-footer"><p>Each pick is adjustable in the workout review.</p><div class="actions"><button type="submit">Review my session <span>→</span></button><a class="button secondary" href="#library">Browse exercise vault</a></div></div>
    </form></section>
  </details>
  <details class="training-generator-disclosure" id="generator-disclosure" open><summary><strong>Session builder</strong><span>01 · Athlete &amp; goal&nbsp;&nbsp; 02 · Build flow&nbsp;&nbsp; 03 · Review</span></summary>
  <section class="panel build-panel"><div class="build-panel-heading"><div><div class="eyebrow">SESSION DESIGN</div><h2>Shape the workout flow</h2></div><span class="build-step">01 / BUILD</span></div>
  ${isCoach() ? `<form id="voice-note-form" class="brief-panel" hidden>
    <h3>Add a GRIT progress note</h3><label>Athlete<select name="athlete" required>${athletes()}</select></label>
    <label>Note<textarea name="note" required maxlength="4000"></textarea></label>
    <button type="button" class="secondary" id="dictate-coach-note">Dictate note</button>
    <div class="actions"><button name="visibility" value="private">Save private coach note</button>
    <button name="visibility" value="athlete_progress" class="secondary">Save GRIT progress note</button>
    <button class="secondary" id="cancel-voice-note" type="button">Cancel</button></div>
  </form><form id="voice-invoice-form" class="brief-panel" hidden>
    <h3>Review invoice draft</h3><label>Athlete<select name="athlete" required>${athletes()}</select></label>
    ${invoiceFields()}<button>Save invoice draft</button></form>` : ''}
  <form id="plan-form">
    <input type="hidden" name="intensity" value="moderate">
    <div class="program-fields core-program-fields">
      <label>Athlete<select id="plan-athlete" name="athlete" required>${athletes()}</select></label>
      <label>Session date<input name="start" type="date" required value="${today()}"></label>
      <label>Sport<select name="sport"><option>Diamond sports</option><option>Softball</option><option>Baseball</option><option>Football</option><option>Track</option><option>Multi-sport</option></select></label>
      <label>Position or event<input name="position" maxlength="80" placeholder="Catcher, outfield, 100 m"></label>
      <input type="hidden" name="time" value=""><input type="hidden" name="frequency" value="1">
      <p id="training-goal" class="training-goal"></p>
    </div>
    <section class="program-athlete-visual" aria-label="Selected athlete">
      <div class="program-athlete-photo"><img id="program-athlete-photo" alt="" hidden><span id="program-athlete-photo-placeholder">GRIT</span></div>
      <div><div class="eyebrow">SESSION FOR</div><h3 id="program-athlete-name">Select an athlete</h3><p id="program-athlete-meta">Sport, position and athlete profile</p></div>
    </section>
    <div class="builder-section-heading"><span class="builder-step">01</span><div><strong>Choose today’s movement goal</strong><small>The sport and athlete profile guide the exercise choices.</small></div></div>
    <div class="build-questions">
      <label>Sport / movement goal<select name="focus" aria-label="Sport and movement goal">${Object.entries(workoutFocus).map(([key,label]) =>
          `<option value="${key}" ${key === 'strength' ? 'selected' : ''}>${escape(label)}</option>`).join('')}</select></label>
      <label>Primary movement or muscle<select name="focus_group" id="workout-focus-group"><option value="full_body" selected>General athletic development</option><option value="hamstrings">Hamstrings</option><option value="glutes">Glutes</option><option value="quads">Quadriceps</option><option value="core">Core</option><option value="upper_back">Upper back</option><option value="shoulders">Shoulders and cuff</option></select></label>
    </div>
    <div class="builder-section-heading"><span class="builder-step">02</span><div><strong>Build around readiness</strong><small>Flag any area that needs a coach’s review before the workout is assigned.</small></div></div>
    <div class="build-questions builder-safety-fields">
      <label>Injury consideration<select name="injuryArea" id="injury-area"><option value="">No known restrictions to add</option><option value="Shoulder / throwing arm">Shoulder or throwing arm</option><option value="Back / trunk">Back or trunk</option><option value="Hip / groin">Hip or groin</option><option value="Knee">Knee</option><option value="Ankle / lower leg">Ankle or lower leg</option><option value="Other coach-reviewed restriction">Other restriction · add coach note</option></select></label>
      <label>Coach note for this draft<textarea id="injury-notes" name="injuryNotes" maxlength="500" rows="2" placeholder="Optional. Note the movement to adapt or avoid; check with the athlete directly about pain."></textarea></label>
    </div>
    <details class="workout-brief-disclosure"><summary><span><span class="eyebrow">COACH INPUT</span><strong>Add a voice or written note</strong></span><span class="disclosure-hint">Optional</span></summary>
    <div class="brief-entry"><label class="brief-mode-label">How would you like to start?<select id="brief-mode"><option value="">Choose Dictate or Type</option><option value="dictate">Dictate</option><option value="type">Type</option></select></label><div id="brief-input-area" hidden><div class="brief-label"><div><div class="eyebrow">WORKOUT BRIEF</div><p id="brief-athlete-status" class="field-help" hidden></p></div><button id="dictate-brief" type="button" class="secondary mic-button" aria-label="Dictate workout brief" title="Dictate workout brief"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"/></svg><span>Dictate</span></button></div>
    <label class="sr-only" for="workout-brief">Describe your workout</label><textarea id="workout-brief" maxlength="1000" placeholder="Example: Regan’s focus is hamstrings. Keep the hinge controlled, include core and movement prep, and finish with a simple bridge challenge. Any recovery notes…"></textarea>
    <div class="brief-actions"><button id="generate-brief" type="button">Generate from brief</button><button id="view-workout-draft" type="button" class="secondary" ${preview.length ? '' : 'hidden'}>View draft</button></div>
    </div>
    </div>
    </details>
    <div class="build-submit-actions"><button name="mode" value="single">Generate session flow <span>→</span></button><span class="field-help">No countdown or fixed session length.</span></div>
    <details class="session-focus-map"><summary>Optional session focus map</summary><p>Choose specific movements for today, or leave any field on auto-select. The top training focus guides the full workout.</p><div class="program-fields">
      ${sessionMapOptions('map_stretch','Stretch and prep',item=>item.vaultCategory==='Dynamic Stretch')}
      ${sessionMapOptions('map_core','Core focus',item=>item.vaultCategory==='Core'||item.category==='Core and stability')}
      ${sessionMapOptions('map_main','GRIT main lift / monthly sport movement',item=>['Main Lift','Single-leg strength','Upper-body strength','Rotational power','Sport-specific athleticism'].includes(item.vaultCategory||item.category))}
      ${sessionMapOptions('map_speed','Speed, acceleration and change of direction',item=>item.vaultCategory==='Agility'||item.category==='Speed and agility')}
    </div></details>
    <details class="program-settings"><summary>Advanced load, equipment and program settings</summary><div class="program-fields">
      <label class="visibility-check"><input name="backFriendly" type="checkbox"> Back-friendly options</label>
      <label>Age<input name="age" type="number" min="11" max="17" value="14" required></label>
      <label>Training experience<select name="experience"><option value="new">New</option><option value="trained">Trained</option></select></label>
      <label>Where to develop<input name="development" maxlength="120" placeholder="Rotation, single-leg strength, acceleration"></label>
      <label>Equipment<select name="equipment"><option value="gym">Full gym</option><option value="medball">Medicine ball and bodyweight</option><option value="bodyweight">Bodyweight only</option></select></label>
      <label>Location<select name="location"><option value="gym">Gym</option><option value="field">Field or track</option><option value="home">Home</option></select></label>
      <label>Existing workload<select name="workload"><option value="normal">Normal</option><option value="high">High</option></select></label>
      <label>Recovery<select name="recovery"><option value="normal">Typical</option><option value="low">Poor</option></select></label>
      <label>Target sets<input type="number" min="1" max="5" name="sets" value="3" required></label>
      <label>Strength reps<input type="number" min="1" max="20" name="reps" value="8" required></label>
      <label>Speed / power reps<input type="number" min="1" max="10" name="speedReps" value="3" required></label>
    </div></details>
    <details class="program-block-options"><summary>Need a longer block? Build one session per week.</summary><div class="program-fields"><label>Plan length<select name="weeks">${[4,5,6,7,8].map(n => `<option value="${n}" ${n===4?'selected':''}>${n} weeks</option>`).join('')}</select></label><label>Program title<input name="program_title" maxlength="90" value="GRIT Performance Block"></label><label>Program pathway<select name="phase"><option value="offseason">Off-season</option><option value="inseason">In-season</option><option value="injury_prevention">Injury prevention</option><option value="sport_specific">Sport-specific</option></select></label><button class="secondary" name="mode" value="block">Create weekly block</button></div></details>
  </form></section></details>
  <section class="panel workout-review" id="workout-review"><div class="row"><div><div class="eyebrow">NEXT STEP</div><h2>Review and assign</h2></div><div class="actions"><button id="print-plan" class="secondary" ${preview.length ? '' : 'disabled'}>Print / export PDF</button><button id="save-program-template" class="secondary" disabled>Save reusable template</button><button id="publish-plan" ${isCoach() && preview.length && planOwner ? '' : 'disabled'}>Assign to athlete</button></div></div>
  <section class="program-athlete-visual review-athlete-visual" aria-label="Program athlete"><div class="program-athlete-photo"><img id="review-athlete-photo" alt="" hidden><span id="review-athlete-photo-placeholder">GRIT</span></div><div><div class="eyebrow">PROGRAM FOR</div><h3 id="review-athlete-name">Select an athlete</h3><p id="review-athlete-meta">Sport · phase · program length</p></div></section>
  <p id="plan-for">${planOwner ? 'Assign to ' + escape(coached().find(a => a.id === planOwner)?.display_name || '') : 'Generate a workout to review it here.'}</p>
  ${isCoach()?`<details class="blueprint-details"><summary>Growth pillars targeted by this session</summary><p>Choose only pillars this workout actually trains. A published priority earns an extra 100 XP when the athlete completes it.</p><div class="blueprint-badges">${[['agility','Agility & Foot Quickness'],['stability','Single-Leg & Hip Stability'],['flow','Body Flow & Elastic Rhythm'],['symmetry','Change-of-Direction Symmetry']].map(([id,label])=>`<label><input type="checkbox" data-workout-pillar value="${id}">${escape(label)}</label>`).join('')}</div></details>`:''}
  <section id="injury-review-gate" class="injury-review-gate" hidden><div class="eyebrow">COACH REVIEW</div><p id="injury-review-text"></p><label class="visibility-check"><input id="confirm-injury-review" type="checkbox"> I reviewed this draft against the athlete’s restrictions.</label><small>The note stays on this device and is not shared with the athlete or family.</small></section>
  <div id="plan-preview">${preview.length ? editablePlan() : '<p class="empty-preview">Your workout draft will appear here.</p>'}</div></section>`;
}
const workoutPicker = [...coachExercises,...addedCore];
function customBuilderSlot(name,title,caption,accept){
  const items=[...new Map(workoutPicker.filter(accept).map(item=>[item.name,item])).values()].sort((a,b)=>a.name.localeCompare(b.name));
  return `<label class="builder-movement-card" data-builder-card="${escape(name)}"><span class="builder-card-heading"><span class="builder-step">${escape(title)}</span><small>${escape(caption)}</small></span>
    <select name="${escape(name)}" data-builder-slot="${escape(name)}"><option value="">Skip this area</option>${items.map(item=>`<option value="${escape(item.name)}">${escape(item.name)}</option>`).join('')}</select>
    <span class="builder-movement-preview" data-builder-preview="${escape(name)}">Choose a movement to see its coaching note.</span></label>`;
}
function sessionMapOptions(name,label,accept) {
  const names=[...new Set(workoutPicker.filter(accept).map(item=>item.name))].sort((a,b)=>a.localeCompare(b));
  return `<label>${label}<select name="${name}"><option value="">Auto-select from focus</option>${names.map(item=>`<option value="${escape(item)}">${escape(item)}</option>`).join('')}</select></label>`;
}

function muscleFocusGraphic(exercises) {
  const groups = sessionFocus(exercises).filter(group => Object.hasOwn(muscleLabels,group));
  if (!groups.length) return '';
  return `<section class="workout-focus" aria-label="Muscle focus">
    <div><h3>Muscle focus</h3><ul>${groups.map((group,index) => `<li><span aria-hidden="true">${index+1}</span>${escape(muscleLabels[group])}</li>`).join('')}</ul></div>
    <div class="workout-focus-figures">${Object.entries(athleteRegions).map(([view,regions]) => {
      const marked = groups.filter(group => Object.hasOwn(regions,group));
      return marked.length ? `<figure aria-hidden="true"><img src="./images/athlete-${view}.webp" alt="" width="720" height="1080" loading="lazy">
        ${marked.map(group => `<span style="left:${regions[group][0]}%;top:${regions[group][1]}%">${groups.indexOf(group)+1}</span>`).join('')}</figure>` : '';
    }).join('')}</div></section>`;
}

function movementWhy(exercise) {
  const { why } = movementFocus(exercise);
  return why ? `<p class="movement-why"><strong>Why this movement</strong> ${escape(why)}</p>` : '';
}

function editablePlan(openIndex = -1) {
  return preview.map((item, index) => `<details class="workout-card" ${index === openIndex ? 'open' : ''}>
    <summary>${escape(item.scheduled_on)} · ${escape(item.title)}</summary>
    ${muscleFocusGraphic(item.exercises)}
    <div class="program-fields">
      <label>Session date<input data-period="${index}" data-field="scheduled_on" type="date" value="${escape(item.scheduled_on)}"></label>
      <label>Session title<input data-period="${index}" data-field="title" maxlength="120" value="${escape(item.title)}"></label>
      <label>Brief (optional)<input data-period="${index}" data-field="brief_text" maxlength="240" value="${escape(item.brief_text ?? item.brief ?? '')}" placeholder="One-line focus or intent"></label>
    </div>
    ${item.exercises.map((ex, step) => {
      const divider = ex.section && ex.section !== item.exercises[step-1]?.section
        ? `<h3 class="timed-section">${escape(ex.section)}</h3>` : '';
      const attrs = `data-period="${index}" data-step="${step}"`;
      return `${divider}<div class="exercise-edit ${ex.section==='GRIT GAME · FINISH STRONG'?'grit-game-exercise':''}"><div class="row"><h3>${escape(ex.name)}${ex.minutes ? ' · ' + escape(ex.minutes) + ' min' : ''}</h3>${ex.anatomy && !ex.reviewRequired ? `<a href="#anatomy/${escape(ex.anatomy)}">Anatomy →</a>` : ''}</div>
      ${movementWhy(ex)}
      <div class="exercise-prescription">
      <label>Sets<input ${attrs} data-exercise="sets" type="number" min="1" max="10" value="${escape(ex.sets)}"></label>
      <label>Reps or time<input ${attrs} data-exercise="reps" maxlength="80" value="${escape(ex.reps)}"></label>
      <label>Rest (seconds)<input ${attrs} data-exercise="rest" type="number" min="0" max="600" value="${escape(ex.rest)}"></label>
      </div><label>Shared coaching cue<textarea ${attrs} data-exercise="cue" maxlength="300">${escape(ex.cue)}</textarea></label>
      <div class="actions"><button type="button" class="secondary" data-dictate-cue>Dictate cue</button>
      <button type="button" class="secondary" ${attrs} data-remove-exercise ${item.exercises.length <= 1 ? 'disabled' : ''}>Remove exercise</button></div></div>`;
    }).join('')}
    <div class="row">
      <label>Exercise library<select data-vault-pick><option value="">Choose an exercise</option>${workoutPicker.map((exercise, i) =>
        `<option value="${i}">${escape(exercise.name)}</option>`).join('')}</select></label>
      <button type="button" class="secondary" data-add-vault="${index}">Add to workout</button>
    </div>
  </details>`).join('');
}
function session() {
  return heading('Session floor') + `${isCoach() ? `<details class="panel calendar-setup"><summary>Connect training calendar</summary>
    <p>Load the upcoming seven days of individual GRIT appointments here, then open a matched athlete’s session.</p>
    <form id="calendar-form"><label>Google OAuth client ID<input name="client" required placeholder="…apps.googleusercontent.com"></label>
    <label>Calendar ID<input name="calendar" type="text" required placeholder="Training calendar ID"></label><button>Load upcoming sessions</button></form>
    <ul class="list" id="calendar-list">${calendarMarkup()}</ul></details>` : ''}
    <section id="session-next" class="panel next-session" hidden></section><section id="session-athlete-card" class="panel session-athlete-card" hidden></section>
    ${isCoach() ? `<section id="session-flow" class="session-flow" hidden>
      <section class="panel session-opening"><div class="eyebrow">SET YOUR INTENTION</div><h2>Why are you here?</h2>
        <div id="session-workout-outline" class="session-workout-outline"><p>Select an athlete to load the exact assigned workout.</p></div>
        <ul class="session-intention-prompts"><li>What are you grateful for?</li><li>What are you curious to learn?</li></ul>
        <p class="field-help">A quick conversation to set a purpose for today. Nothing is recorded.</p>
      </section>
    </section>` : ''}
    <section class="panel session-stopwatch-panel"><div class="row"><div><div class="eyebrow">SESSION FLOOR</div><h2>Stopwatch</h2></div><output id="session-stopwatch-readout" class="session-stopwatch-readout" aria-label="Elapsed time">00:00</output></div>
    <p class="field-help">Count up from zero or set a starting time. No workout intervals or countdown.</p>
    <div class="session-stopwatch-adjust"><label>Minutes<input id="stopwatch-minutes" type="number" min="0" max="999" step="1" value="0"></label><label>Seconds<input id="stopwatch-seconds" type="number" min="0" max="59" step="1" value="0"></label><button id="stopwatch-set" class="secondary" type="button">Set time</button></div>
    <div class="actions"><button id="session-start">Begin session + start clock</button><button id="session-pause" class="secondary">Pause clock</button><button id="session-reset" class="secondary">Reset clock</button><button id="session-finish" class="secondary" ${isCoach()?'':'hidden'}>End session</button></div>
    <label>Display encouragement<select id="feedback"><option value="none">None</option><option value="effort">Purposeful effort</option>
    <option value="focus">Reset and refocus</option><option value="resilience">Keep going</option></select></label>
    <p id="pair-status" role="status"></p><div class="actions">${isCoach() ? '<button id="pair" class="secondary">Pair a TV</button>' : ''}
    <a id="tv-link" class="button secondary" href="#display" target="_blank" rel="noopener">Open display ↗</a>
    <button id="unpair" class="secondary" hidden>End pairing</button></div>
  </section>
  <section class="panel"><h2>Log a session</h2>
    <form id="score-form"><label>Athlete<select id="score-athlete" name="athlete" required>${athletes()}</select></label>
    <section class="session-score-card" aria-label="Session scoring">
      <div class="session-score-heading"><div><div class="eyebrow">50-POINT SESSION GOAL</div><h3>Show up. Stay with it. Keep going.</h3></div><output id="grit-total" aria-live="polite">Select an athlete</output></div>
      <p class="session-score-principle">One standard for everyone: show up, stay with the assigned work, give your best for today, and reset quickly after any outcome. Scores reflect choices and response, not athletic ability.</p>
      <div class="goal-meter"><span class="goal-marker" aria-hidden="true"></span><meter id="session-score-meter" min="0" max="50" value="0" aria-label="Current session score, 50 point target"></meter></div>
      <p class="score-showed-up"><span>Showing up</span><strong id="score-attendance">+20 points when selected</strong></p>
      <div id="grit-scores" class="session-point-awards"></div>
      <div class="session-point-row session-point-bonus"><div><strong>Encouragement + positive response</strong><small>Log a teammate encouragement or positive response. +1 extra-credit point per tap.</small></div><div class="session-point-action"><output id="score-bonus">0 extra-credit points</output><div class="score-adjust-actions"><button class="secondary" type="button" data-bonus="-1" aria-label="Remove one encouragement point">−1</button><button class="secondary" type="button" data-bonus="1" aria-label="Add one encouragement point">+1</button></div></div></div>
      <div class="session-point-row session-point-deduction"><div><strong>Discouraging or dismissive remarks</strong><small>Deduct 5 for statements like “I can’t,” “I won’t,” or “I don’t want to.” Honest feedback about pain, fatigue, or needed adjustments earns a safe plan.</small></div><div class="session-point-action"><output id="score-deductions">0 points off</output><div class="score-adjust-actions"><button class="secondary" type="button" data-deduct="-5" aria-label="Restore five points">Undo 5</button><button class="secondary" type="button" data-deduct="5" aria-label="Deduct five points">−5</button></div></div></div>
      <p id="session-score-moment" class="score-moment" aria-live="polite">Fail or succeed, the next step is the same: get up quickly and keep going.</p>
      <div class="session-focus-progress"><label>Monthly focus movement<input id="score-focus-movement" maxlength="120" placeholder="Movement being developed this month"></label>
        <label>Marginal growth on this movement since last session<select id="score-focus-progress"><option value="">Not rated</option><option value="0">0 · Still working toward it</option><option value="1">1 · Small step</option><option value="2">2 · Clear progress</option><option value="3">3 · Strong progress</option><option value="4">4 · Major step forward</option><option value="5">5 · New level reached</option></select></label></div>
    </section>
    <label>Private coach notes<textarea id="notes" name="notes" maxlength="4000"></textarea></label>
    <div class="actions"><button ${coached().length ? '' : 'disabled'}>Save Grit score</button><button type="button" id="dictate" class="secondary">Dictate</button><span id="score-save-status" class="field-help" role="status"></span></div>
    </form>
    <p>${coached().length ? 'Choose an athlete to see their scheduled training and recent scores.' : prompt()}</p>
  </section></div>
  <div class="grid"><section class="panel"><h2>Training schedule</h2><div id="session-progress-link"></div><div id="session-plans"></div></section>
  <section class="panel"><h2>Recent sessions</h2><div id="session-logs"></div></section></div>
  ${isCoach()?'<section class="panel grit-leaderboard-panel"><div class="eyebrow">WHO IS HUNGRY FOR THE WORK?</div><h2>GRIT leaderboard</h2><div id="grit-leaderboard-session">Choose an athlete to load the team leaderboard.</div></section>':''}`;
}

function library(readOnlyPreview=false) {
  return heading('Exercise vault', 'Browse ' + exercises.length + ' exercises, including your GRIT coaching vault.') + `
    <details class="vault-sessions" id="vault-speed-sessions"><summary><span class="vault-grit-mark">GRIT<span>.</span></span><span class="vault-session-summary"><strong>1-hour plyometric + speed sessions</strong><small>Three plans · acceleration · change of direction</small></span><span class="vault-open-label">Open sessions</span></summary>
      <div class="vault-session-content"><div class="eyebrow">GRIT PERFORMANCE SESSIONS</div><p class="vault-session-intro">General session templates. Adjust volume to training age, readiness, surface and movement quality.</p>
        <div class="vault-session-grid">${speedSessions.map((session,index)=>`<details class="vault-session-card"><summary><span class="eyebrow">SESSION 0${index+1} · 60 MIN</span><strong>${escape(session.title)}</strong><small>${escape(session.focus)}</small></summary>
          <ol>${session.phases.map(([time,title,description])=>`<li><time>${escape(time)}</time><div><strong>${escape(title)}</strong><p>${escape(description)}</p></div></li>`).join('')}</ol>
        </details>`).join('')}</div>
        <details class="cod-guide"><summary>Change-of-direction drill guide</summary><ul>${changeOfDirectionGuide.map(([title,description])=>`<li><strong>${escape(title)}</strong><p>${escape(description)}</p></li>`).join('')}</ul></details>
        <p class="field-help vault-safety-note">Use qualified supervision and a clear training area. Rest between explosive efforts. Stop or regress when speed, landing control or comfort changes.</p>
      </div>
    </details>
    <section class="panel"><div class="eyebrow">GRIT ON TURF</div><p>Bring speed, power, and change of direction into your training.</p><a class="button secondary" href="#turf">Explore GRIT on Turf →</a></section>
    <section class="panel"><div class="grid"><label>Search exercises<input id="search" type="search" placeholder="Search movements"></label>
    <label>Category<select id="category"><option value="">All categories</option>${categories.map(cat => `<option>${cat}</option>`).join('')}</select></label>
    <label>Equipment<select id="equipment"><option value="">All exercises</option><option value="home">Home suitable</option></select></label>
    <label>GRIT Vault<select id="coach-category"><option value="">Whole library</option><option value="all">All coach exercises</option>${coachCategories.map(cat => `<option>${escape(cat)}</option>`).join('')}</select></label></div>
    <p id="exercise-count" role="status"></p><div id="exercise-list"></div></section>`;
}

function anatomyView(readOnlyPreview=false) {
  return `<section class="feature-heading anatomy-heading anatomy-feature">
    <div class="eyebrow">GRIT PERFORMANCE</div>
    <h1 class="page-title">Performance <em>anatomy</em></h1>
    <p class="anatomy-intro">Explore the muscle groups that support each movement. Learn what each muscle does, how to engage and strengthen it, what weakness may change in the body or in play, and ways to reduce injury risk. This is a learning guide, not a diagnosis.</p>
    <a href="${readOnlyPreview?'#athlete-preview/training':'#program'}">${isCoach()?(readOnlyPreview?'View athlete training →':'Open coach workout studio →'):'GRIT Training →'}</a>
  </section>
  <section class="panel movement-panel" aria-label="Sport anatomy">
    <div class="movement-panel-heading"><div><div class="eyebrow">EXPLORE BY SPORT</div><h2>Choose a sport and focus</h2></div></div>
    <nav class="anatomy-steps" aria-label="Anatomy steps"><button type="button" data-anatomy-step="0">1 · Choose</button><button type="button" data-anatomy-step="1">2 · Explore</button><button type="button" data-anatomy-step="2">3 · Learn</button></nav>
    <div class="movement-selectors" data-anatomy-pane="0">
      <label>Sport<select id="anatomy-sport">${Object.entries(sportAnatomy).map(([id, sport]) =>
        `<option value="${id}">${escape(sport.title)}</option>`).join('')}</select></label>
      <label>Movement<select id="anatomy-movement"></select></label>
    </div>
    <div class="anatomy-step-action" data-anatomy-pane="0"><button type="button" data-anatomy-go="1">Explore the movement →</button></div>
    <div class="anatomy-layout">
      <section class="athlete-explorer" data-anatomy-pane="1" aria-label="Muscle regions">
        <div class="row"><div><h3>Action and muscle map</h3><p class="field-help">Select a marker on either figure to learn about that muscle group.</p></div></div>
        <div class="anatomy-visuals">
          <div id="athlete-map" class="athlete-map" aria-label="Sport-specific action image with selectable muscle markers"></div>
          <aside class="anatomical-schematic" aria-label="General anatomy map">
            <div class="eyebrow">GENERAL ANATOMY</div>
            <div class="schematic-figure" id="anatomy-schematic">
              <img src="./images/anatomy-muscle-rear-side.png" width="395" height="546" alt="Muscle anatomy illustration showing rear and side views">
              <div class="schematic-points" id="schematic-points"></div>
            </div>
            <strong class="schematic-selected" id="schematic-selected" aria-live="polite">Choose a muscle</strong>
            <p class="field-help">Approximate body regions; not a diagnostic map.</p>
          </aside>
        </div>
      </section>
      <section class="anatomy-learn" data-anatomy-pane="2" hidden><div class="anatomy-step-action"><button type="button" class="secondary" data-anatomy-go="1">← Back to image</button></div><div class="anatomy-detail" id="muscle-info" aria-live="polite"></div><div id="movement-detail"></div></section>
    </div>
  </section>
  <section class="muscle-browser" data-anatomy-pane="1" hidden><div class="row"><h2>Explore by muscle</h2></div>
    <div id="muscle-buttons" class="muscle-cards" aria-label="Muscle groups">${Object.entries(muscles).map(([id, data]) =>
      `<button class="secondary" type="button" data-muscle="${id}" aria-label="Explore ${escape(data[0])}" aria-pressed="false"><strong>${escape(data[0])}</strong><span aria-hidden="true">↗</span></button>`).join('')}</div>
  </section>`;
}
function lab() {
  return `<section class="feature-heading"><div class="eyebrow">GRIT PERFORMANCE</div>
    ${heading('Performance Metrics', 'One-rep Smith machine hip thrust · calibrated video estimate.')}</section>
    <section class="panel hip-thrust-panel"><div class="eyebrow">AVAILABLE NOW · ONE REP</div><h2>Hip thrust bar speed</h2>
      <p>Upload a side-view clip. Mark the outside edge of a 45 cm plate as the scale, then mark the plate center at the bottom and at lockout for one rep. GRIT estimates mean bar speed across that rise. It does not measure force or instantaneous speed.</p>
      <label>Upload an iPhone slow-motion or regular video<input id="clip" type="file" accept="video/*"></label>
      <div id="video-stage" class="video-stage" hidden><video id="video" controls playsinline preload="metadata"></video><canvas id="plate-overlay" aria-label="Video annotation canvas"></canvas></div>
      <div class="program-fields hip-thrust-settings">
        <label>Clip timing<select id="time-multiplier"><option value="0.125" selected>240 fps iPhone slow-motion playback</option><option value="0.25">120 fps slow-motion playback</option><option value="0.5">60 fps slow-motion playback</option><option value="1">Normal-speed video</option></select></label>
        <label>Known plate diameter (cm)<input id="plate-diameter" type="number" min="10" max="100" step="0.1" value="45"></label>
      </div>
      <p class="field-help">Pause at a clear frame and draw an ellipse around the full plate face. Then pause at the rep’s bottom and lockout frames and tap the center of the same plate. Use one rep only.</p>
      <div class="actions hip-thrust-actions"><button id="mark-plate" class="secondary" type="button" disabled>1 · Mark 45 cm plate</button>
        <button id="mark-bottom" class="secondary" type="button" disabled>2 · Mark bottom</button>
        <button id="mark-lockout" class="secondary" type="button" disabled>3 · Mark lockout</button>
        <button id="calculate-hip-thrust" type="button" disabled>Calculate one rep</button>
        <button id="clear-hip-thrust" class="secondary" type="button" disabled>Clear marks</button></div>
      <p id="hip-thrust-status" class="field-help" role="status">Choose a clip to begin.</p><output id="hip-thrust-result" aria-live="polite"></output>
    </section>
    ${coached().length ? `<section class="panel metric-save-panel"><h2>Save this result</h2><form id="metric-form"><label>Athlete<select name="athlete" required>${athletes()}</select></label>
      <label>Test name<input name="test" value="Smith machine hip thrust · one-rep mean bar speed" maxlength="100" required></label>
      <button id="save-metric" disabled>Save measurement</button></form><p id="metric-status" role="status"></p></section>` : ''}
    <section class="panel coming-soon-panel"><div class="eyebrow">COMING SOON</div><h2>Other performance tests</h2>
      <p>Jump, swing, medicine-ball velocity, and acceleration tests will appear here as their video workflows are refined.</p></section>`;
}
function portal() {
  const accessRoute = /^#portal\/(?:access|athlete)\/[a-f0-9]{64}$/.test(location.hash);
  return heading(isAthlete() ? 'Your GRIT progress' : 'Family portal', isAthlete() ? 'Your training, measurements and shared progress notes.' : 'View training and progress for profiles linked to your account.') + `
    ${familyHomeScreenPrompt()}
    ${familyNotificationsMarkup()}
    <section class="panel">${profiles.length ? `<label>Athlete<select id="portal-athlete">${athletes(profiles)}</select></label>` :
    `<p>${user ? 'There are no athlete profiles linked to this account.' : 'Open the private access link from your coach to set or enter your PIN.'}</p>`}
    ${!user||accessRoute?'<div id="family-pin-access"></div>':''}</section>

    <section id="portal-homework" class="panel athlete-homework-panel" aria-labelledby="portal-homework-title"><div class="eyebrow">YOUR NEXT STEP</div>
      <div class="athlete-homework-heading"><h2 id="portal-homework-title">Homework</h2><span id="portal-homework-status" class="homework-status">Choose an athlete</span></div>
      <div id="portal-homework-content" class="athlete-homework-content"><p>Choose an athlete to view assigned homework.</p></div></section>
    <section id="portal-next" class="panel next-session" hidden></section>
    <section class="panel athlete-progress-notes"><div class="eyebrow">GRIT NOTES</div><h2>Progress notes from your coach</h2><div id="portal-athlete-progress-notes">Loading your notes…</div></section>
    <div class="grid"><section class="panel"><h2>Assigned training</h2><div id="portal-plans"></div></section>
    <section class="panel"><h2>Performance measurements</h2><div id="portal-metrics"></div></section>
    <section class="panel"><h2>GRIT progress</h2><div id="portal-scores"></div></section>
    <section class="panel"><h2>Shared progress notes</h2><div id="portal-family-notes"></div></section>
    <section class="panel family-payment-panel"><h2>Payments</h2><div id="portal-invoices"></div><div id="portal-payment-links"></div></section></div>
    ${!isCoach()?`${trainingProgramCards()}${trainingRequestPanel()}`:''}
    ${isCoach() ? `<section class="panel"><div class="eyebrow">FAMILY PAYMENTS</div><h2>Payment QR image</h2><p>Upload the original QR image. It will appear for linked family accounts beside published invoices.</p>
      <form id="coach-payment-form"><label>Choose the PayPal QR image<input name="qr_image" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <div class="coach-payment-preview"><img id="coach-payment-qr-preview" alt="Current family payment QR" hidden><span id="coach-payment-qr-placeholder">No QR image uploaded</span></div>
      <div class="actions"><button type="submit">Save payment QR</button><button id="remove-payment-qr" class="secondary" type="button" disabled>Remove QR</button></div>
      <p id="coach-payment-status" class="field-help" role="status">JPG, PNG or WebP · Max 2 MB · Uploaded unchanged.</p></form></section>` : ''}`;
}
function display() {
  const scoreControls=(field,down,up)=>isCoach()?`<div class="tv-score-entry-actions"><button class="secondary" type="button" data-tv-score-field="${field}" data-tv-score-delta="${down}" aria-label="Subtract ${Math.abs(down)} ${field.replace('score_','')} points">−</button><button type="button" data-tv-score-field="${field}" data-tv-score-delta="${up}" aria-label="Add ${up} ${field.replace('score_','')} points">+</button></div>`:'';
  return `<section class="tv-display">
    <header class="tv-branding"><div class="tv-brand-mark">GRIT<span>.</span></div><div class="tv-wall-clock" aria-label="Gym clock"><time id="display-wall-time">--:--</time><span id="display-wall-date">Loading date…</span></div><div class="tv-live-tag"><i></i> LIVE GRIT SESSION</div></header>
    <div class="tv-live-grid">
      <section class="tv-athlete"><div class="tv-photo-wrap"><img id="display-photo" alt="" hidden><span id="display-photo-placeholder">GRIT</span></div>
        <div class="eyebrow">ON THE FLOOR</div><h2 id="display-athlete">GRIT Athlete</h2><p id="display-context">Ready for today’s work.</p>
      </section>
      <section class="tv-workout"><div class="eyebrow">TODAY’S WORK</div><h3 id="display-session-title">Select an athlete on the Session Floor</h3>
        <ol id="display-workout" class="tv-workout-list"><li>Assigned workout will appear here.</li></ol>
        <div id="display-grit-run" class="tv-grit-run" aria-live="polite"><div><span class="eyebrow" id="display-grit-run-label">GRIT RUN · READY</span><strong id="display-grit-run-name">GRIT Run</strong></div><output id="display-grit-run-clock">00:30</output><p id="display-grit-run-athlete">Ready when you are.</p></div></section>
      <section class="tv-scores"><div class="eyebrow">GRIT IN ACTION</div><div class="tv-total"><span>SESSION SCORE · 50 POINT TARGET</span><strong id="display-score-total">—</strong></div>
        <div class="goal-meter tv-goal-meter"><span class="goal-marker" aria-hidden="true"></span><meter id="display-score-meter" class="tv-score-meter" min="0" max="50" value="0" aria-label="Session points toward 50-point goal"></meter></div>
        <div class="tv-score-breakdown"><p><span>Showed up</span><b id="display-value-attendance">—</b></p>
          <div class="tv-score-entry"><div><span>On task + completed movement</span><b id="display-value-effort">0 / 10</b></div>${scoreControls('score_effort',-1,1)}</div>
          <div class="tv-score-entry"><div><span>Best effort</span><b id="display-value-attitude">0 / 10</b></div>${scoreControls('score_attitude',-1,1)}</div>
          <div class="tv-score-entry"><div><span>Resilience + elasticity · reset and re-engage</span><b id="display-value-resilience">0 / 10</b></div>${scoreControls('score_resilience',-1,1)}</div>
          <div class="tv-score-entry"><div><span>Encouragement · extra credit</span><b id="display-value-bonus">+0</b></div>${scoreControls('score_bonus',-1,1)}</div>
          <div class="tv-score-entry"><div><span>Points off</span><b id="display-value-deductions">0</b></div>${scoreControls('score_deductions',-5,5)}</div>
        </div>
        ${isCoach()?'<p id="display-score-control-status" class="tv-score-control-status" role="status">Coach controls · pair this display to update the live score.</p>':''}
        <p class="tv-score-principle">Every athlete earns credit for effort, focus, and the response to challenge.</p>
        <aside class="tv-next"><div class="eyebrow">UP NEXT</div><p id="display-next">Next session will appear here</p></aside></section>
    </div>
    <section class="tv-prompt-card" aria-live="polite"><div class="eyebrow" id="display-prompt-state">READY FOR GRIT</div><ol id="display-prompts"><li>Opening questions will appear when the coach selects an athlete.</li></ol></section>
    <footer class="tv-encouragement"><p id="display-encouragement">BETTER THAN YESTERDAY.</p><h2 id="display-feedback"></h2><p id="display-score-moment" class="tv-score-moment"></p><p id="display-status">Waiting for coach connection</p></footer>
    <div class="tv-controls"><button id="display-run-sound" class="secondary" aria-pressed="false">Enable GRIT Run sound</button><button id="fullscreen" class="secondary">Full screen</button><a class="button secondary" href="#home">Return to GRIT</a></div>
  </section>`;
}

const formData = (form, submitter) => Object.fromEntries(new FormData(form, submitter || undefined));
function listen(id, event, handler) { $(id)?.addEventListener(event, handler); }
function formAction(id, handler, status = announce) {
  listen(id, 'submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = event.submitter || form.querySelector('button[type=submit],button:not([type])');
    if (button?.disabled) return;
    const data = formData(form, event.submitter);
    if (button) button.disabled = true;
    const account = user?.id;
    try { await handler(data, form); }
    catch (error) { if (account === user?.id) status(explain(error)); }
    finally { if (button && !button.dataset.locked) button.disabled = false; }
  });
}
async function reloadProfiles() {
  const account = user?.id;
  const result = account ? await get(db.from('grit_athletes').select('id,display_name,sport,position,grit_motto,goals,strengths,development_focus,grit_monthly_focus_movement,photo_path,coach_id').order('display_name').limit(1000)) : [];
  if (account === user?.id) profiles = result;
}
async function profilePhoto(profile, image, placeholder) {
  if (!image) return;
  image.hidden = true;
  if (placeholder) placeholder.hidden = false;
  if (!profile?.photo_path) return;
  const id = profile.id;
  try {
    const {signedUrl} = await get(db.storage.from('grit-athlete-photos').createSignedUrl(profile.photo_path,3600));
    if (!image.isConnected || image.dataset.athlete !== id) return;
    image.onload = () => { if (image.dataset.athlete !== id) return; image.hidden = false; if (placeholder) placeholder.hidden = true; };
    image.onerror = () => { if (image.dataset.athlete !== id) return; image.hidden = true; if (placeholder) placeholder.hidden = false; };
    image.src = signedUrl;
  } catch {
    if (image.isConnected && image.dataset.athlete === id) image.alt = 'Private profile photo unavailable';
  }
}
function clearAthleteLoginBackdrop() {
  document.body.classList.remove('athlete-login-backdrop');
  document.body.style.removeProperty('--athlete-login-art');
  document.getElementById('athlete-login-photo-overlay')?.remove();
  delete document.body.dataset.athleteBackdrop;
}
async function applyAthleteLoginBackdrop(profile) {
  clearAthleteLoginBackdrop();
  if (isCoach() || !user || !profile?.photo_path || !profiles.some(item=>item.id===profile.id)) return;
  const athleteId=profile.id, accountId=user.id;
  document.body.dataset.athleteBackdrop=athleteId;
  try {
    const {signedUrl}=await get(db.storage.from('grit-athlete-photos').createSignedUrl(profile.photo_path,3600));
    const page=document.body.dataset.page;
    if (user?.id!==accountId || !['portal','profile','dashboard'].includes(page) || document.body.dataset.athleteBackdrop!==athleteId) return;
    document.body.style.setProperty('--athlete-login-art',`url("${signedUrl}")`);
    const photoOverlay=document.createElement('div');
    photoOverlay.id='athlete-login-photo-overlay';
    photoOverlay.className='athlete-login-photo-overlay';
    photoOverlay.setAttribute('aria-hidden','true');
    photoOverlay.style.backgroundImage=`url("${signedUrl}")`;
    document.querySelector('.layout')?.prepend(photoOverlay);
    document.body.classList.add('athlete-login-backdrop');
  } catch { /* The portal remains readable if this profile has no available photo. */ }
}
function readSchedule(id) {
  return get(db.from('grit_training').select('id,scheduled_on,title,brief_text,exercises').eq('athlete_id', id)
    .order('scheduled_on').limit(200));
}
const scoreColumns = 'id,logged_at,scale_max,scale_start,scale_step,effort,attitude,resilience,deductions,extra_points,score_total,focus_movement,focus_progress';
const totalOf = record => dimensionNames.reduce((total, name) => total + record[name], 0);
const isSessionGoalScore = record => Number(record.scale_max) === 50 && Number(record.scale_start) === 20;
function scoreHistory(records, notes = [], selfScores = []) {
  const rows = records.map((item, index) => {
    const previous = records[index + 1];
    const modern = isSessionGoalScore(item);
    const itemTotal = modern ? Number(item.score_total ?? Math.max(0,20+totalOf(item)+Number(item.extra_points||0)-Number(item.deductions||0))) : totalOf(item);
    const previousTotal = previous ? (isSessionGoalScore(previous) ? Number(previous.score_total ?? Math.max(0,20+totalOf(previous)+Number(previous.extra_points||0)-Number(previous.deductions||0))) : totalOf(previous)) : null;
    const delta = previous && isSessionGoalScore(previous) === modern ? itemTotal - previousTotal : null;
    const change = delta == null ? '' : ' · ' + (delta > 0 ? '+' : '') + delta + ' vs prior session';
    const note = notes.find(note => note.session_id === item.id)?.body;
    const selfScore=selfScores.find(entry=>entry.session_id===item.id)?.self_score;
    const breakdown = modern
      ? `Showed up 20 · On task + completed ${item.effort}/10 · Best effort ${item.attitude}/10 · Resilience + elasticity ${item.resilience}/10 · Extra credit +${Number(item.extra_points||0)} · Points off ${Number(item.deductions||0)}`
      : dimensionNames.map(name => dimensionLabels[name] + ' ' + item[name]).join(' · ');
    const focus = item.focus_movement ? ` · ${escape(item.focus_movement)} progress ${item.focus_progress??'—'}/5` : '';
    const totalLabel = modern ? `${itemTotal} points · ${itemTotal >= 50 ? '50-point target reached' : '50-point target'}${itemTotal>50?` · +${itemTotal-50} extra credit`:''}` : `${totalOf(item)} / ${item.scale_max * 3}`;
    return `<li><strong>${totalLabel} · ${fmt(item.logged_at)}</strong>
    <small>${breakdown}${focus}</small>${selfScore!=null?`<small>Athlete self-score ${selfScore}/50${Number(selfScore)>50?` · +${Number(selfScore)-50} extra credit`:''} · ${Number(selfScore)===itemTotal?'matched coach score':`${Number(selfScore)>itemTotal?'+':''}${Number(selfScore)-itemTotal} vs coach score`}</small>`:''}
    ${change ? `<small>${escape(change.slice(3))}</small>` : ''}${note ? compactNoteMarkup(note,'Read session note') : ''}</li>`;
  });
  return rows.length ? `<ul class="list">${rows.join('')}</ul>` : '<p>No scores recorded.</p>';
}
async function showNextSession(id, target, quiet=false) {
  if (!target) return;
  target.dataset.athlete = id;
  target.hidden = !id;
  if(!quiet) target.textContent = id ? 'Finding the next GRIT session…' : '';
  if (!id) return;
  const appointmentRequest = db.from('grit_appointments').select('starts_at').eq('athlete_id',id)
    .gte('starts_at',new Date().toISOString()).order('starts_at').limit(5);
  const [calendar] = await Promise.allSettled([get(appointmentRequest)]);
  if (!target.isConnected || target.dataset.athlete !== id) return;
  const profile = profiles.find(item => item.id === id);
  const synced = calendar.status === 'fulfilled' && Array.isArray(calendar.value) ? calendar.value : [];
  const imported = isCoach() ? calendarEvents.find(group =>
    group.name.toLowerCase() === profile?.display_name.trim().toLowerCase())?.appointments || [] : [];
  if(calendar.status==='rejected'&&!imported.length) { target.innerHTML='<div class="eyebrow">Next GRIT session</div><h2>Calendar unavailable</h2><p>We could not load the GRIT calendar. Try again later.</p>'; return; }
  const date = nextSession([...synced,...imported.map(starts_at=>({starts_at}))]);
  target.innerHTML = `<div class="eyebrow">Next GRIT session</div>
    <h2>${escape(date || 'No upcoming GRIT calendar event')}</h2>
    ${profile ? `<p>${escape(profile.display_name)}</p>` : ''}`;
}
function refreshVisibleSessions() {
  if(!user||document.visibilityState==='hidden') return;
  const page=route();
  if(page==='home') {
    if(isCoach()) void loadCoachTodaySessions(true);
    else if(isAthlete()) { void showNextSession(profiles[0]?.id,$('athlete-home-next'),true); void loadAthleteUpdates(profiles[0]?.id,$('athlete-home-updates')); }
    return;
  }
  if(page==='profile') { void showNextSession(selected,$('athlete-profile-next'),true); void loadAthleteUpdates(selected,$('athlete-profile-updates')); return; }
  if(page==='program'&&isAthlete()) { void loadAthleteHomework(profiles[0]?.id); void loadAthleteSessionSelfScore(profiles[0]?.id,$('athlete-session-self-score')); return; }
  if(page==='portal') {
    void showNextSession($('portal-athlete')?.value||profiles[0]?.id,$('portal-next'),true);
    void loadAthleteHomework($('portal-athlete')?.value||profiles[0]?.id,'portal-homework-content','portal-homework-status');
    return;
  }
  if(page==='roster') {
    const id=$('roster-athlete')?.value||selected;
    if(profiles.some(profile=>profile.id===id)) void showNextSession(id,$('roster-next'),true);
    return;
  }
  if(page==='session') { void showNextSession($('score-athlete')?.value||selected,$('session-next'),true); return; }
  if(page==='athlete-preview') {
    const section=location.hash.split('/')[1]||'home';
    const target=section==='profile' ? $('athlete-profile-next')
      : section==='home' ? $('athlete-home-next') : null;
    if(target) void showNextSession(selected,target,true);
    if(section==='training')void loadAthleteHomework(selected);
  }
}
async function showRosterPlans(id) {
  const target=$('roster-assigned-plans');
  if (!target) return;
  target.dataset.athlete=id;
  target.textContent=id?'Loading saved workouts…':'Choose an athlete to load saved workouts.';
  if (!id) return;
  try {
    const plans=await readSchedule(id);
    if (!target.isConnected||target.dataset.athlete!==id) return;
    target.innerHTML=plans.length?planRows(plans,false,isCoach()):'<p>No saved workouts yet.</p>';
  } catch(error) {
    if (target.isConnected&&target.dataset.athlete===id) target.textContent='Saved workouts could not be loaded. '+explain(error);
  }
}
async function loadCoachHomework(id) {
  const form=$('coach-homework-form'),status=$('coach-homework-status');
  if(!form)return;
  form.dataset.athlete=id||''; delete form.dataset.assignment;
  form.reset(); form.elements.due_on.value=today(7);
  if(status)status.textContent=id?'Loading current homework…':'Choose an athlete.';
  if(!id)return;
  try {
    const rows=await get(db.from('grit_homework_assignments').select('id,due_on,options')
      .eq('athlete_id',id).order('assigned_at',{ascending:false}).limit(1));
    if(!form.isConnected||form.dataset.athlete!==id)return;
    const row=rows[0];
    if(row){
      form.dataset.assignment=row.id; form.elements.due_on.value=row.due_on||today(7);
      const options=Array.isArray(row.options)?row.options:[];
      form.elements.assignment.value=homeworkAssignmentText(options,row.selected_option);
      if(status)status.textContent=`Editing current assignment · due ${row.due_on||'date not set'}`;
    } else if(status)status.textContent='No homework assigned. Add an assignment here.';
  } catch(error){if(form.isConnected&&form.dataset.athlete===id&&status)status.textContent='Homework could not be loaded. '+explain(error);}
}
function showSessionIdentity(id, plans = []) {
  const card = $('session-athlete-card');
  const flow=$('session-flow');
  if (!card) return;
  const profile = coached().find(item=>item.id===id);
  if (!profile) { card.hidden = true; card.replaceChildren(); if(flow)flow.hidden=true; liveSessionPlan=null; return; }
  const next = plans.find(item=>item.scheduled_on >= today()) || plans[0];
  const exercises = Array.isArray(next?.exercises) ? next.exercises : [];
  liveSessionPlan=next||null;
  card.hidden = false;
  card.innerHTML = `<div class="athlete-profile-hero session-identity-hero">
    <div class="athlete-photo-wrap"><img id="session-athlete-photo" data-athlete="${escape(profile.id)}" alt="${escape(profile.display_name)}" hidden><span id="session-photo-placeholder" aria-hidden="true">GRIT</span></div>
    <div><div class="eyebrow">IN SESSION</div><h2>${escape(profile.display_name)}</h2>
      <p>${escape([profile.sport,profile.position].filter(Boolean).join(' · ') || 'Athlete')}</p>
      ${profile.grit_motto ? `<blockquote>${escape(profile.grit_motto)}</blockquote>` : ''}
      ${profile.goals||profile.strengths||profile.development_focus ? `<details class="compact-profile-notes"><summary>Profile notes · Open details</summary>
        ${profile.goals?`<p><strong>Goals</strong><br>${escape(profile.goals)}</p>`:''}
        ${profile.strengths?`<p><strong>Strengths</strong><br>${escape(profile.strengths)}</p>`:''}
        ${profile.development_focus?`<p><strong>Development focus</strong><br>${escape(profile.development_focus)}</p>`:''}</details>`
        : '<p class="field-help">Training focus is set in this athlete’s profile.</p>'}</div>
  </div>`;
  if(flow) flow.hidden=false;
  const outline=$('session-workout-outline');
  if(outline) outline.innerHTML=`<div class="eyebrow">${next?'TODAY’S PLAN':'WORKOUT OUTLINE'}</div>${exercises.length?compactWorkoutMarkup(next?.title||'Assigned workout',next?.scheduled_on||'Assigned plan',exercises,'compact-workout',next?.brief_text):'<p>Assign a workout before starting the timer.</p>'}`;
  const image = $('session-athlete-photo');
  if (image) image.dataset.athlete = profile.id;
  void profilePhoto(profile,image,$('session-photo-placeholder'));
}
async function syncDisplayIdentity(id, plans = []) {
  const profile = coached().find(item=>item.id===id);
  if (!profile) displayIdentity = { ...displayIdentity, athlete_name:'', athlete_context:'', athlete_photo_url:'', session_title:'', next_session:'', workout_display:[], score_message:'', session_prompt_state:'idle', session_prompts:[], homework_display:[] };
  else {
    const currentPlan = plans.find(item=>item.scheduled_on >= today()) || plans[0];
    const exercises = Array.isArray(currentPlan?.exercises) ? currentPlan.exercises.slice(0,10).map(ex=>({
      name:String(ex.name||'Exercise').slice(0,100), section:String(ex.section||'').slice(0,50),
      sets:String(ex.sets||'').slice(0,20), reps:String(ex.reps||'').slice(0,40), rest:String(ex.rest||'').slice(0,20), minutes:String(ex.minutes||'').slice(0,20),
    })) : [];
    let photoUrl = '';
    if (profile.photo_path) {
      try { photoUrl = (await get(db.storage.from('grit-athlete-photos').createSignedUrl(profile.photo_path,28800))).signedUrl || ''; } catch {}
    }
    let upcoming = [];
    try {
      upcoming = await get(db.from('grit_appointments').select('athlete_id,starts_at')
        .gte('starts_at',new Date().toISOString()).order('starts_at').limit(100));
    } catch {}
    const next = upcoming.find(row=>row.athlete_id !== id && coached().some(item=>item.id===row.athlete_id));
    const nextAthlete = next && coached().find(item=>item.id===next.athlete_id);
    displayIdentity = { ...displayIdentity,
      athlete_name:profile.display_name.slice(0,100),
      athlete_context:[profile.sport,profile.position].filter(Boolean).join(' · ').slice(0,120),
      athlete_photo_url:photoUrl.slice(0,2000),
      session_title:(currentPlan?.title || 'GRIT training session').slice(0,160),
      next_session:nextAthlete && next ? `${nextAthlete.display_name} · ${sessionTimeLabel(next.starts_at)}`.slice(0,160) : 'Next session to be scheduled',
      workout_display:exercises, score_message:'', session_prompt_state:'opening',
        session_prompts:['Why are you here?','What are you grateful for?','What are you curious to learn?'],homework_display:[],
    };
  }
  paintClock({ ...timer, ...displayIdentity });
  channel?.postMessage({ ...timer, ...displayIdentity });
  if (pairing) {
    const token=pairing;
    try { await get(db.from('grit_display').update(displayIdentity).eq('token',token).select('token').single()); }
    catch (error) { if (token===pairing) announce('Display identity could not sync. '+explain(error)); }
  }
}
async function showAthlete(id, mode) {
  const target = $(mode + '-plans');
  const side = $(mode + (mode === 'session' ? '-logs' : '-metrics'));
  const progress = $('portal-scores');
  if (!target || !side) return;
  void showNextSession(id,$(mode + '-next'));
  if (mode === 'portal') void showImportedProgressNotes(id,$('portal-athlete-progress-notes'));
  if (mode === 'portal') {
  }
  const placeholder = id ? 'Loading…' : 'Choose an athlete.';
  target.textContent = side.textContent = placeholder;
  if (progress) progress.textContent = placeholder;
  if (mode === 'session') showSessionIdentity(id);
  if (!id) return;
  const scoring = db.from('grit_session_logs').select(scoreColumns).eq('athlete_id', id).order('logged_at', { ascending:false }).limit(20);
  const other = mode === 'session'
    ? db.from('grit_coach_notes').select('session_id,body').eq('athlete_id', id).not('session_id','is',null).order('created_at',{ascending:false}).limit(25)
    : db.from('grit_metrics').select('test,value,unit,measured_at').eq('athlete_id', id).order('measured_at', { ascending:false }).limit(30);
  const selfScoreRequest=mode==='session'?get(db.from('grit_session_self_scores').select('session_id,self_score').eq('athlete_id',id).order('submitted_at',{ascending:false}).limit(50)):Promise.resolve([]);
  try {
    const [plans, records, extras, selfScores] = await Promise.all([readSchedule(id), get(scoring), get(other), selfScoreRequest]);
    if (!target.isConnected || $(mode === 'session' ? 'score-athlete' : 'portal-athlete')?.value !== id) return;
    target.innerHTML = plans.length ? planRows(plans,mode === 'session') : '<p>No sessions assigned.</p>';
    if (mode === 'session') {
      showSessionIdentity(id,plans);
      void syncDisplayIdentity(id,plans);
      for (const button of target.querySelectorAll('[data-open-assigned]')) button.addEventListener('click', () =>
        showWorkoutFullscreen(id,plans[Number(button.dataset.openAssigned)]));
      side.innerHTML = scoreHistory(records, extras, selfScores);
      return;
    }
    progress.innerHTML = scoreHistory(records);
    const rows = extras.map(item => `<li><strong>${escape(item.test)}</strong><small>${escape(item.value)} ${escape(item.unit)} · ${fmt(item.measured_at)}</small></li>`);
    side.innerHTML = rows.length ? `<ul class="list">${rows.join('')}</ul>` : '<p>No results recorded.</p>';
  } catch (error) { if (target.isConnected) target.textContent = side.textContent = explain(error); }
}
function bindShare() {
  listen('share-grit','click', async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title:'GRIT Athlete Training',url:shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      announce('GRIT link copied. Paste it into a message when you’re ready.');
    } catch (error) {
      if (error?.name !== 'AbortError') announce('Copy this link to share GRIT: ' + shareUrl);
    }
  });
}
async function showImportedProgressNotes(id, target) {
  if (!target) return;
  target.dataset.athlete = id || '';
  target.textContent = id ? 'Loading your dated GRIT notes…' : '';
  if (!id) return;
  try {
    const notes = await get(db.from('grit_athlete_progress_notes').select('note_date,body,source_title')
      .eq('athlete_id',id).order('note_date',{ascending:false}).order('created_at',{ascending:false}).limit(100));
    if (!target.isConnected || target.dataset.athlete !== id) return;
    if (!notes.length) { target.innerHTML = '<p>No dated progress notes yet.</p>'; return; }
    const item = note => `<li><strong>${escape(fmt(note.note_date))}</strong><span class="progress-note-title">${escape(note.source_title||'Progress note')}</span>${compactNoteMarkup(note.body,'Read progress note')}</li>`;
    target.innerHTML = `<ul class="list progress-latest">${item(notes[0])}</ul>${notes.length > 1 ?
      `<details class="progress-history"><summary>See ${notes.length - 1} earlier ${notes.length === 2 ? 'entry' : 'entries'}</summary><ul class="list">${notes.slice(1).map(item).join('')}</ul></details>` : ''}`;
  } catch (error) {
    if (target.isConnected && target.dataset.athlete === id) target.textContent = 'Your progress notes could not be loaded. ' + explain(error);
  }
}

function gritLeaderboardMarkup(rows, athleteId) {
  const ordered=(rows||[]).filter(row=>row.week_score!==null&&row.week_score!==undefined)
    .sort((a,b)=>Number(b.week_score)-Number(a.week_score));
  const own=ordered.find(row=>row.athlete_id===athleteId);
  if(!ordered.length)return '<p>No session scores yet. Scores appear after a coach saves a session.</p>';
  const peers=ordered.filter(row=>row.athlete_id!==athleteId);
  let match=null;
  if(own&&peers.length){
    const sameSport=peers.filter(row=>own.sport&&row.sport&&String(row.sport).toLowerCase()===String(own.sport).toLowerCase());
    const pool=sameSport.length?sameSport:peers;
    match=pool.sort((a,b)=>Math.abs(Number(a.week_score)-Number(own.week_score))-Math.abs(Number(b.week_score)-Number(own.week_score)))[0];
  }
  const delta=own?.prior_week_score==null?null:Number(own.week_score)-Number(own.prior_week_score);
  const deltaLabel=delta==null?'No prior-week score yet':`${delta>0?'+':''}${delta.toFixed(1)} points vs previous 7 days`;
  const progress=own?.focus_progress==null?'Focus progress not rated yet':`${escape(own.focus_movement||'Monthly focus')} · ${Number(own.focus_progress).toFixed(1)} / 5 progress`;
  const leaderboard=ordered.map((row,index)=>`<li class="grit-leaderboard-row ${row.athlete_id===athleteId?'is-current-athlete':''}"><span class="grit-leaderboard-rank">${index+1}</span><strong>${escape(row.display_name)}${row.athlete_id===athleteId?' · You':''}</strong><span class="grit-leaderboard-points">${Number(row.week_score).toFixed(1)} <small>/ 50</small></span></li>`).join('');
  return `<div class="grit-leaderboard-summary"><div class="grit-own-score"><span class="eyebrow">YOUR LAST 7 DAYS</span><strong>${own?`${Number(own.week_score).toFixed(1)} <small>/ 50</small>`:'—'}</strong><span>${escape(deltaLabel)}</span><span>${own?`${Number(own.session_count)||0} scored session${Number(own.session_count)===1?'':'s'}`:'No scored sessions this week'}</span><span>${progress}</span></div>${match?`<div class="grit-peer-match"><span class="eyebrow">CLOSEST MATCH</span><strong>${escape(match.display_name)}</strong><span>${Math.abs(Number(match.week_score)-Number(own.week_score)).toFixed(1)} points apart this week</span></div>`:''}</div>
    <details class="grit-leaderboard-list" open><summary><span class="eyebrow">TEAM LEADERBOARD · LAST 7 DAYS</span><span>${ordered.length} scored</span></summary><ol>${leaderboard}</ol><p class="field-help">The leaderboard compares recent session averages. Your personal trend also shows change from your own previous 7 days.</p></details>`;
}
async function loadGritLeaderboard(id,target,scoreTarget=null) {
  if(!target||!id||(!isAthlete()&&!isFamily()&&!isCoach()))return;
  target.dataset.athlete=id;
  target.textContent='Loading your score and team leaderboard…';
  try{
    const rows=await get(db.rpc('grit_weekly_leaderboard',{target_athlete_id:id}));
    if(!target.isConnected||target.dataset.athlete!==id)return;
    const own=(rows||[]).find(row=>row.athlete_id===id);
    if(scoreTarget?.isConnected)scoreTarget.textContent=own?.week_score==null?'—':`${Number(own.week_score).toFixed(1)} / 50`;
    target.innerHTML=gritLeaderboardMarkup(rows,id);
  }catch(error){
    if(target.isConnected&&target.dataset.athlete===id)target.textContent='The Grit leaderboard is unavailable right now. '+explain(error);
  }
}
function bindBlueprintLeaderboard(activeAthlete) {
 const root=$('blueprint-board-list'),select=$('blueprint-board-metric'),division=$('blueprint-board-division'),choice=$('blueprint-metric-choice');if(!root||!select)return ()=>{};
 let mode='effort',seq=0;
 async function load(){const id=activeAthlete(),version=++seq;if(!id){root.textContent='Choose an athlete.';return;}root.innerHTML='<li>Loading…</li>';
  try {const result=await get(db.rpc('grit_blueprint_leaderboard',{target:id,metric:select.value}));if(!root.isConnected||version!==seq)return;
   if(!result.age_division){division.textContent='Age division not set';root.innerHTML='<li>A coach must publish an age division before this athlete can be ranked.</li>';return;}
   division.textContent=result.age_division+' · same coach roster';const lower=['shuttle_5_10_5','dash_20_yard','dash_40_yard'].includes(select.value);
   const rows=result.rows||[];
   if(mode==='performance'){const groups=groupPerformanceByUnit(rows,lower);root.innerHTML=groups.length?groups.map(group=>group.rows.map((r,i)=>`<li><strong>${i+1}. ${escape(r.name)}${r.own?' · You':''}</strong><small>${escape(r.value)} ${escape(group.unit)} · ranked within ${escape(group.unit)}</small></li>`).join('')).join(''):'<li>No results recorded for this test yet.</li>';return;}
   const ordered=rows.slice().sort((a,b)=>Number(b.xp)-Number(a.xp)||String(a.name).localeCompare(String(b.name)));root.innerHTML=ordered.length?ordered.map((r,i)=>`<li><strong>${i+1}. ${escape(r.name)}${r.own?' · You':''}</strong><small>${escape(r.xp)} XP · 🔥 ${escape(r.streak)} weeks</small></li>`).join(''):'<li>No results recorded yet.</li>';
  }catch(e){if(root.isConnected&&version===seq)root.textContent='Leaderboard unavailable: '+explain(e);}}
 document.querySelectorAll('[data-board-mode]').forEach(button=>button.addEventListener('click',()=>{mode=button.dataset.boardMode;document.querySelectorAll('[data-board-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));choice.hidden=mode!=='performance';void load();}));select.addEventListener('change',load);return load;
}
function bindChallenges(readOnlyPreview=false) {
  const people=isCoach()?coached():profiles;
  const selector=$('challenges-athlete-select');
  const scoreTarget=$('challenges-score-leaderboard');
  const scoreValue=$('challenges-own-score');
  const activeAthlete=()=>selector?.value||selected||people[0]?.id||'';
  const loadBlueprintBoard=bindBlueprintLeaderboard(activeAthlete);
  const loadScores=()=>{
    const id=activeAthlete();
    if(!id){if(scoreTarget)scoreTarget.textContent='No linked athlete profile is available.';return;}
    void loadGritLeaderboard(id,scoreTarget,scoreValue);
  };
  selector?.addEventListener('change',()=>{
    selected=selector.value;
    const runAthlete=$('grit-run-athlete');
    if(runAthlete&&[...runAthlete.options].some(option=>option.value===selected)){runAthlete.value=selected;runAthlete.dispatchEvent(new Event('change',{bubbles:true}));}
    loadScores();
    void loadBlueprintBoard();
    void loadGritRunLeaderboard();
  });
  loadScores();
  void loadBlueprintBoard();
  void loadGritRunLeaderboard();
  if(!readOnlyPreview&&!isFamily()&&user&&(isCoach()||isAthlete()))bindGritRun(isCoach()?'studio':'athlete');
}
function cardWeekFloor() { return gritWeekStart(); }
async function loadGritCard(id,target,allowSubmit=true) {
  if(!target||!id||!isAthlete()) return;
  target.dataset.athlete=id;
  target.textContent='Loading this week’s GRIT Card…';
  try {
    const week=cardWeekFloor();
    const [sent,received,roster]=await Promise.all([
      get(db.from('grit_cards').select('id,recipient_athlete_id,message,anonymous,status,review_note,share_with_family,week_start,submitted_at')
        .eq('sender_athlete_id',id).eq('week_start',week).order('submitted_at',{ascending:false}).limit(1).maybeSingle()),
      get(db.from('grit_cards').select('id,sender_athlete_id,message,anonymous,week_start,submitted_at')
        .eq('recipient_athlete_id',id).eq('status','approved').gte('week_start',today(-28)).order('submitted_at',{ascending:false}).limit(5)),
      allowSubmit?get(db.rpc('grit_card_roster')):Promise.resolve([]),
    ]);
    if(!target.isConnected||target.dataset.athlete!==id) return;
    const peers=(roster||[]).filter(item=>item.athlete_id!==id);
    const status=sent?.status==='approved'
      ? `<p class="grit-card-state">Card approved and shared with ${escape(peers.find(p=>p.athlete_id===sent.recipient_athlete_id)?.display_name||'your teammate')}${sent.share_with_family?' and their linked family portal':''}.</p><blockquote>${escape(sent.message)}</blockquote>`
      : sent?.status==='pending' ? '<p class="grit-card-state">Your card is with your coach for review. It will stay private until approved.</p>'
      : sent?.status==='needs_revision' ? `<p class="grit-card-state">Your coach asked for a revision. This draft has not been shared.</p>${sent.review_note?`<p>${escape(sent.review_note)}</p>`:''}` : '';
    const form=allowSubmit&&(!sent||sent.status==='needs_revision')?`<form class="grit-card-form" id="grit-card-form">
      <label>Choose a teammate<select name="recipient" required><option value="">Choose one</option>${peers.map(item=>`<option value="${escape(item.athlete_id)}">${escape(item.display_name)}</option>`).join('')}</select></label>
      <label>Your encouragement<textarea name="message" required minlength="8" maxlength="500" placeholder="Share something kind, specific, and encouraging."></textarea></label>
      <label class="grit-card-anonymous"><input type="checkbox" name="anonymous"> Show this as “A GRIT teammate”</label>
      <label class="grit-card-family-share"><input type="checkbox" name="share_with_family"> Share it in their linked family portal after coach approval</label>
      <p class="field-help">Keep it kind. Don’t include contact details or private information. Your coach reviews it before it reaches the athlete or linked family.</p>
      <button type="submit" ${peers.length?'':'disabled'}>Send for coach review</button>
      ${peers.length?'':'<p class="field-help">No other athlete profiles are available for a card yet.</p>'}</form>`:'';
    const inbox=received.length?`<div class="grit-card-inbox"><div class="eyebrow">ENCOURAGEMENT RECEIVED</div>${received.map(card=>{
      const sender=card.anonymous?'A GRIT teammate':peers.find(p=>p.athlete_id===card.sender_athlete_id)?.display_name||'A GRIT teammate';
      return `<blockquote><p>${escape(card.message)}</p><cite>${escape(sender)}</cite></blockquote>`;
    }).join('')}</div>`:'<p class="field-help">Approved teammate encouragement will appear here.</p>';
    target.innerHTML=status+form+inbox;
    const formNode=target.querySelector('#grit-card-form');
    if(formNode) formNode.addEventListener('submit',async event=>{
      event.preventDefault();
      if(!isAthlete()||profiles[0]?.id!==id) return;
      const data=new FormData(formNode), recipient=String(data.get('recipient')||''), message=String(data.get('message')||'').trim();
      if(!peers.some(item=>item.athlete_id===recipient)||message.length<8||message.length>500) return;
      const button=formNode.querySelector('button[type=submit]');button.disabled=true;
      try {
        await get(db.from('grit_cards').insert({sender_athlete_id:id,recipient_athlete_id:recipient,week_start:week,message,
          anonymous:data.get('anonymous')==='on',share_with_family:data.get('share_with_family')==='on'}).select('id').single());
        await loadGritCard(id,target,true);
      } catch(error) { button.disabled=false; announce(explain(error)); }
    });
  } catch(error) {
    if(target.isConnected&&target.dataset.athlete===id) target.textContent='This week’s GRIT Card is unavailable. '+explain(error);
  }
}

async function loadFamilyGritCards(id,target) {
  if(!target||!isFamily()) return;
  if(!id) { target.textContent='Select a linked athlete to view approved GRIT Cards shared with your family.'; return; }
  target.dataset.athlete=id;
  target.textContent='Loading shared cards…';
  try {
    const cards=await get(db.from('grit_cards').select('id,message,week_start,submitted_at')
      .eq('recipient_athlete_id',id).eq('status','approved').eq('share_with_family',true)
      .order('submitted_at',{ascending:false}).limit(12));
    if(!target.isConnected||target.dataset.athlete!==id||!isFamily())return;
    target.innerHTML=cards.length?cards.map(card=>`<article class="family-grit-card"><div class="eyebrow">${escape(fmt(card.submitted_at))}</div><p>${escape(card.message)}</p></article>`).join('')
      : '<p>Approved GRIT Cards shared with your family will appear here.</p>';
  } catch(error) {
    if(target.isConnected&&target.dataset.athlete===id)target.textContent='Shared GRIT Cards are unavailable right now. '+explain(error);
  }
}

async function loadCoachGritCards() {
  const target=$('coach-grit-card-list');
  if(!target||!isCoach()) return;
  const coach=user?.id;
  target.textContent='Loading cards for review…';
  try {
    const cards=await get(db.from('grit_cards').select('id,sender_athlete_id,recipient_athlete_id,message,anonymous,share_with_family,week_start,submitted_at')
      .eq('status','pending').order('submitted_at').limit(50));
    if(!target.isConnected||coach!==user?.id||!isCoach()) return;
    const list=coached();
    target.innerHTML=cards.length?cards.map(card=>{
      const sender=list.find(a=>a.id===card.sender_athlete_id)?.display_name||'Athlete';
      const recipient=list.find(a=>a.id===card.recipient_athlete_id)?.display_name||'Teammate';
      return `<article class="grit-card-review" data-grit-card="${escape(card.id)}"><div class="eyebrow">${escape(sender)} → ${escape(recipient)} · ${escape(card.week_start)}</div>
        <blockquote>${escape(card.message)}</blockquote><p class="field-help">${card.anonymous?'Recipient sees “A GRIT teammate.”':'Recipient sees the sender’s name.'} ${card.share_with_family?'The linked family portal will also show this card after approval.':''} Review for kindness and private information.</p>
        <div class="actions"><button type="button" data-card-review="approve" data-card="${escape(card.id)}">Approve and publish</button><button class="secondary" type="button" data-card-review="revise" data-card="${escape(card.id)}">Send back for revision</button></div></article>`;
    }).join(''):'<p>No GRIT Cards are waiting for review.</p>';
      target.onclick=async event=>{
      const button=event.target.closest('[data-card-review]');
      if(!button||!isCoach()||coach!==user?.id) return;
      button.disabled=true;
      const approved=button.dataset.cardReview==='approve';
      try {
        await get(db.from('grit_cards').update({status:approved?'approved':'needs_revision',
          review_note:approved?null:'Please keep the message kind, specific, and free of private or identifying details.',reviewed_at:new Date().toISOString()})
          .eq('id',button.dataset.card).eq('status','pending').select('id').single());
        announce(approved?'GRIT Card approved and added to the athlete portal.':'GRIT Card returned to the athlete for revision.');
        await loadCoachGritCards();
      } catch(error) { button.disabled=false;announce(explain(error)); }
    };
  } catch(error) {
    if(target.isConnected&&coach===user?.id) target.textContent='GRIT Cards could not be loaded. '+explain(error);
  }
}

async function showPrivateNotes(id) {
  const section = $('coach-progress-notes');
  const list = $('coach-progress-note-list');
  if (!section || !list) return;
  section.dataset.athlete = id;
  section.hidden = !id;
  list.textContent = id ? 'Loading notes…' : '';
  if (!id) return;
  try {
    const notes = await get(db.from('grit_coach_notes').select('body,created_at')
      .eq('athlete_id',id).is('session_id',null).order('created_at',{ascending:false}).limit(20));
    if (!section.isConnected || section.dataset.athlete !== id) return;
    list.innerHTML = notes.length ? '<ul class="list">' + notes.map(note =>
      `<li><strong>${fmt(note.created_at)}</strong>${compactNoteMarkup(note.body,'Read private note')}</li>`).join('') + '</ul>' : '<p>No private progress notes yet.</p>';
  } catch (error) {
    if (section.isConnected && section.dataset.athlete === id) list.textContent = explain(error);
  }
}
function setRosterSelection(id) {
  const select = $('roster-athlete');
  if (select) select.value = id || '';
}
function invoiceFields() {
  return `<label>Session date<input type="date" name="session_on" value="${today()}" required></label>
    <label>Description<input name="description" maxlength="150" value="GRIT training session" required></label>
    <label>Amount (USD)<input name="amount" inputmode="decimal" required placeholder="0.00"></label>`;
}

async function saveInvoice(athlete,data) {
  const cents = invoiceCents(data.amount.trim());
  if (!coached().some(profile => profile.id === athlete)) throw new Error('Choose an athlete.');
  if (!cents || !data.session_on || !data.description.trim()) throw new Error('Enter a valid session date, description and dollar amount.');
  await get(db.from('grit_invoices').insert({
    athlete_id:athlete, session_on:data.session_on, description:data.description.trim(), amount_cents:cents,
  }));
}

const familyNotesRequest = id => get(db.from('grit_family_notes').select('id,body,created_at')
  .eq('athlete_id',id).order('created_at',{ascending:false}).limit(50));
const invoiceRequest = id => get(db.from('grit_invoices').select('id,session_on,description,amount_cents,published,paid')
  .eq('athlete_id',id).order('session_on',{ascending:false}).limit(75));
const paymentRequest = id => get(db.from('grit_payment_options').select('qr_image_path').eq('coach_id',id).maybeSingle());

function sharedNotesMarkup(notes,coach = false) {
  return notes.length ? '<ul class="list">' + notes.map(note =>
    `<li><strong>${fmt(note.created_at)}</strong>${compactNoteMarkup(note.body,'Read shared note')}
      ${coach ? `<button type="button" class="secondary" data-unpublish-note="${escape(note.id)}">Remove from family portal</button>` : ''}</li>`).join('') + '</ul>'
    : '<p>No shared notes yet.</p>';
}

function invoiceMarkup(invoices,coach = false) {
  if (!invoices.length) return '<p>No invoices yet.</p>';
  const unpaid = invoices.filter(row => row.published && !row.paid);
  const total = unpaid.reduce((cents,row) => cents + row.amount_cents,0);
  const summary = unpaid.length ? `<p class="invoice-balance"><strong>${invoiceAmount(total)} unpaid</strong> <span>· ${unpaid.length} ${unpaid.length === 1 ? 'invoice' : 'invoices'}</span></p>` : '';
  return summary + '<ul class="list">' + invoices.map(row => `<li>
    <strong>${escape(row.description)} · ${invoiceAmount(row.amount_cents)}</strong>
    <small>${escape(row.session_on)} · ${row.paid ? 'Paid' : row.published ? 'Unpaid' : 'Draft'}</small>
    ${coach ? `<div class="actions">
      ${!row.published ? `<button type="button" data-invoice-action="publish" data-invoice="${escape(row.id)}">Publish to family</button>` :
        `<button type="button" class="secondary" data-invoice-action="share" data-invoice="${escape(row.id)}">Share portal link</button>
        <button type="button" class="secondary" data-invoice-action="${row.paid ? 'unpaid' : 'paid'}" data-invoice="${escape(row.id)}">${row.paid ? 'Mark unpaid' : 'Mark paid'}</button>`}
      </div>` : ''}</li>`).join('') + '</ul>';
}

function loadRosterRecords(id) {
  const section = $('coach-family-records');
  if (!section) return;
  section.dataset.athlete = id;
  section.hidden = !id;
  $('roster-invoice-form').reset();
  $('coach-family-link').hidden = true;
  $('family-link-value').value = '';
  $('coach-athlete-link').hidden = true;
  $('athlete-link-value').value = '';
  const jobs = [
    [$('coach-family-notes'),familyNotesRequest,notes => sharedNotesMarkup(notes,true)],
    [$('coach-invoice-list'),invoiceRequest,invoices => invoiceMarkup(invoices,true)],
  ];
  for (const [target,load,renderList] of jobs) {
    target.textContent = id ? 'Loading…' : '';
    if (!id) continue;
    load(id).then(rows => {
      if (section.isConnected && section.dataset.athlete === id) target.innerHTML = renderList(rows);
    }).catch(error => {
      if (section.isConnected && section.dataset.athlete === id) target.textContent = explain(error);
    });
  }
}

async function loadPortalRecords(id) {
  const notes = $('portal-family-notes'), invoices = $('portal-invoices'), links = $('portal-payment-links');
  notes.textContent = invoices.textContent = id ? 'Loading…' : 'Choose an athlete.';
  links.textContent = '';
  const athlete = profiles.find(item => item.id === id);
  if (!athlete) return;
  const current = () => notes.isConnected && $('portal-athlete')?.value === id;
  const show = (request,target,markup) => request
    .then(result => { if (current()) target.innerHTML = markup(result); })
    .catch(error => { if (current()) target.textContent = explain(error); });
  await Promise.all([
    show(familyNotesRequest(id),notes,sharedNotesMarkup),
    show(invoiceRequest(id),invoices,rows => invoiceMarkup(rows.filter(row => row.published))),
  ]);
  if(isAthlete()) { if(current()) links.innerHTML='<p>Family payment information is shown in the family portal.</p>'; return; }
  try {
    const options=await paymentRequest(athlete.coach_id);
    if(!current()) return;
    if(!options?.qr_image_path) { links.innerHTML='<p>Payment QR image not set up yet.</p>'; return; }
    const result=await get(db.storage.from('grit-payment-qr').createSignedUrl(options.qr_image_path,3600));
    if(current()&&result?.signedUrl) links.innerHTML=`<a class="family-qr-link" href="${escape(result.signedUrl)}" target="_blank" rel="noopener noreferrer"><img src="${escape(result.signedUrl)}" alt="Scan the GRIT payment QR code"><span>Open the QR image to scan ↗</span></a>`;
  } catch(error) { if(current()) links.textContent='Payment QR is unavailable. '+explain(error); }
}

async function familyPinRequest(input, sessionToken) {
  const response = await fetch(url + '/functions/v1/family-pin',{
    method:'POST',cache:'no-store',
    headers:{'Content-Type':'application/json',apikey:key,...(sessionToken ? {Authorization:'Bearer ' + sessionToken} : {})},
    body:JSON.stringify(input),
  });
  const result = await response.json();
  return result;
}

function bindFamilyLink(section) {
  listen('issue-family-link','click',async event => {
    const id = section.dataset.athlete;
    if (!id || !coached().some(profile => profile.id === id)) return;
    if (!window.confirm('Create a private family link? This replaces any current link and removes access for the old PIN.')) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const {session} = await get(db.auth.getSession());
      if (!session) throw new Error('Sign in as a coach first.');
      const result = await familyPinRequest({action:'issue',athlete:id},session.access_token);
      if (result.state !== 'issued') throw new Error('The family link could not be created. Try again.');
      if (!section.isConnected || section.dataset.athlete !== id) return;
      $('family-link-value').value = new URL('#portal/access/' + result.token,shareUrl).href;
      $('coach-family-link').hidden = false;
      announce('Family link created. Share it privately. The family has seven days to set their PIN.');
    } catch (error) {
      if (section.isConnected) announce(explain(error));
    } finally { button.disabled = false; }
  });
  listen('share-family-link','click',async () => {
    const field = $('family-link-value');
    const link = field.value;
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({title:'GRIT Family Access',url:link});
      else { await navigator.clipboard.writeText(link); announce('Private family link copied. Paste it into a message for the family.'); }
    } catch (error) {
      if (error?.name !== 'AbortError') { field.select(); announce('Copy the private family link from the field.'); }
    }
  });
}

function bindAthleteLink(section) {
  listen('issue-athlete-link','click',async event => {
    const id = section.dataset.athlete;
    if (!id || !coached().some(profile => profile.id === id)) return;
    if (!window.confirm('Create a private athlete link? This replaces the current athlete PIN link for this profile.')) return;
    const button=event.currentTarget; button.disabled=true;
    try {
      const {session}=await get(db.auth.getSession());
      if (!session) throw new Error('Sign in as a coach first.');
      const result=await familyPinRequest({action:'issue-athlete',athlete:id},session.access_token);
      if (result.state!=='issued') throw new Error('The athlete link could not be created. Try again.');
      if (!section.isConnected||section.dataset.athlete!==id) return;
      $('athlete-link-value').value=new URL('#portal/athlete/'+result.token,shareUrl).href;
      $('coach-athlete-link').hidden=false;
      announce('Athlete link created. Share it privately. The athlete has seven days to set their PIN.');
    } catch(error) { if (section.isConnected) announce(explain(error)); }
    finally { button.disabled=false; }
  });
  listen('share-athlete-link','click',async()=>{
    const link=$('athlete-link-value').value;
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({title:'GRIT Athlete Access',text:'Set up your private GRIT athlete PIN.',url:link});
      else { await navigator.clipboard.writeText(link); announce('Private athlete link copied. Paste it into a message for the athlete.'); }
    } catch(error) { if (error?.name!=='AbortError') { $('athlete-link-value').select(); announce('Copy the private athlete link from the field.'); } }
  });
}

async function bindFamilyPin() {
  const target = $('family-pin-access');
  const athleteLink = location.hash.match(/^#portal\/athlete\/([a-f0-9]{64})$/)?.[1];
  const token = athleteLink || location.hash.match(/^#portal\/access\/([a-f0-9]{64})$/)?.[1];
  const scope = athleteLink ? 'athlete' : 'family';
  if (!target || !token) return;
  target.textContent = athleteLink ? 'Checking the private athlete link…' : 'Checking the private family link…';
  try {
    const status = await familyPinRequest({action:'status',token,scope});
    if (!target.isConnected) return;
    if (!['setup','login'].includes(status.state)) {
      target.textContent = status.state === 'invalid' ? `This link has expired or been replaced. Ask your coach for a new ${athleteLink?'athlete':'family'} link.` :
        'GRIT could not check the link. Try opening it again in a moment.';
      return;
    }
    const setup = status.state === 'setup';
    const field = (name,label) => `<label>${label}<input type="password" name="${name}" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" required></label>`;
    target.innerHTML = `<form id="family-pin-form" class="brief-panel">
      <h2>${setup ? (athleteLink?'Create your GRIT athlete PIN':'Create your family PIN') : (athleteLink?'Enter your GRIT athlete PIN':'Enter your family PIN')}</h2>
      ${field('pin','Four-digit PIN')}
      ${setup ? field('confirm','Confirm PIN') : ''}
      <label class="visibility-check"><input type="checkbox" name="remember"> Keep me signed in on this device</label>
      <button>${setup ? 'Save PIN and sign in' : 'Sign in with PIN'}</button>
      <p id="family-pin-status" role="status"></p></form>`;
    formAction('family-pin-form',async data => {
      if (setup && data.pin !== data.confirm) throw new Error('The PINs must match.');
      const result = await familyPinRequest({action:status.state,token,pin:data.pin,confirm:data.confirm,scope});
      if (result.state !== 'verified') {
        const messages = {
          wrong:'That PIN did not match. Try again.',
          locked:'Too many attempts. Wait 15 minutes or ask your coach to reset the link.',
          invalid:`This link has expired or been replaced. Ask your coach for a new ${athleteLink?'athlete':'family'} link.`,
          format:'Enter and confirm a four-digit PIN.',
          login:'The PIN is already set. Reopen the link to enter it.',
        };
        throw new Error(messages[result.state] || 'Could not sign in. Try opening the link again.');
      }
      setRemember(data.remember === 'on');
      await get(db.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token}));
      if (location.hash === (athleteLink?'#portal/athlete/':'#portal/access/') + token) history.replaceState(null,'','#home');
    },message => { const status = $('family-pin-status'); if (status) status.textContent = message; });
  } catch {
    if (target.isConnected) target.textContent = 'GRIT could not check the link. Try opening it again in a moment.';
  }
}

function bindCoachPayments() {
  const account = user?.id;
  const payments = $('coach-payment-form');
  if (!payments || !isCoach()) return;
  let currentPath='';
  const showPreview=async path=>{
    currentPath=path||'';
    const image=$('coach-payment-qr-preview'),placeholder=$('coach-payment-qr-placeholder'),remove=$('remove-payment-qr');
    if(remove) remove.disabled=!currentPath;
    if(!image||!placeholder) return;
    if(!currentPath) {image.hidden=true;image.removeAttribute('src');placeholder.hidden=false;return;}
    try {
      const {signedUrl}=await get(db.storage.from('grit-payment-qr').createSignedUrl(currentPath,3600));
      if(!payments.isConnected||account!==user?.id||currentPath!==path) return;
      image.src=signedUrl;image.hidden=false;placeholder.hidden=true;
    } catch(error) { if(payments.isConnected) $('coach-payment-status').textContent='Saved QR preview unavailable. '+explain(error); }
  };
  paymentRequest(account).then(options=>{if(payments.isConnected&&account===user?.id)void showPreview(options?.qr_image_path);})
    .catch(error=>{if(payments.isConnected)announce(explain(error));});
  formAction('coach-payment-form',async data=>{
    if(!isCoach()||account!==user?.id) throw new Error('Sign in as the coach to update family payment options.');
    const file=data.qr_image;
    if(file&&file.size>0) {
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024) throw new Error('Choose a JPG, PNG or WebP QR image under 2 MB.');
      const ext=file.type==='image/jpeg'?'jpg':file.type==='image/png'?'png':'webp';
      const path=`${account}/payment-qr.${ext}`;
      await get(db.storage.from('grit-payment-qr').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'}));
      await get(db.from('grit_payment_options').upsert({coach_id:account,qr_image_path:path}));
      await showPreview(path);
    } else if(!currentPath) throw new Error('Choose the original payment QR image first.');
    const status=$('coach-payment-status');if(status)status.textContent='Payment QR saved. Families will see this original image beside their invoices.';
  },message=>{const status=$('coach-payment-status');if(status)status.textContent=message;});
  listen('remove-payment-qr','click',async event=>{
    if(!isCoach()||account!==user?.id||!currentPath)return;
    event.currentTarget.disabled=true;
    const path=currentPath;
    try {
      await get(db.from('grit_payment_options').update({qr_image_path:null}).eq('coach_id',account).select('coach_id').single());
      await showPreview('');
      await get(db.storage.from('grit-payment-qr').remove([path]));
      $('coach-payment-status').textContent='Family payment QR removed.';
    } catch(error) { event.currentTarget.disabled=false;announce(explain(error)); }
  });
}

function bindRosterRecords() {
  const section = $('coach-family-records');
  if (!section) return;
  bindFamilyLink(section);
  bindAthleteLink(section);
  formAction('roster-invoice-form',async (data,form) => {
    const id = section.dataset.athlete;
    await saveInvoice(id,data);
    if (form.isConnected && section.dataset.athlete === id) {
      loadRosterRecords(id);
      announce('Invoice draft saved.');
    }
  });
  section.addEventListener('click',async event => {
    const button = event.target.closest('[data-invoice-action],[data-unpublish-note]');
    const id = section.dataset.athlete;
    if (!button || !id) return;
    button.disabled = true;
    try {
      if (button.dataset.unpublishNote) {
        await get(db.from('grit_family_notes').delete().eq('athlete_id',id).eq('id',button.dataset.unpublishNote));
      } else {
        const action = button.dataset.invoiceAction;
        if (action === 'share') {
          const url = new URL('#portal',shareUrl).href;
          const text = 'A GRIT training invoice is available in your Family Portal.';
          if (navigator.share) await navigator.share({title:'GRIT Family Portal',text,url});
          else { await navigator.clipboard.writeText(text + ' ' + url); announce('Portal message copied. Choose the recipient in your messaging app.'); }
          return;
        }
        const values = action === 'publish' ? { published:true } : { paid:action === 'paid' };
        await get(db.from('grit_invoices').update(values).eq('athlete_id',id).eq('id',button.dataset.invoice));
      }
      if (section.isConnected && section.dataset.athlete === id) loadRosterRecords(id);
    } catch (error) { if (error?.name !== 'AbortError' && section.isConnected) announce(explain(error)); }
    finally { button.disabled = false; }
  });
}

async function loadRosterPulse() {
 const root=$('roster-pulse-list');if(!root||!isCoach())return;
 try {const rows=await get(db.rpc('grit_roster_pulse'));if(!root.isConnected)return;root.innerHTML=rows.length?rows.map(r=>{const rank=rankForXP(r.xp),targets=(r.badges||[]).map(id=>PERFORMANCE_UNLOCK_BADGES.find(b=>b.id===id)?.label).filter(Boolean);return `<article class="roster-pulse-row"><strong>${escape(r.name)}</strong><p>${escape([r.sport,r.position].filter(Boolean).join(' · ')||'Sport not set')} · ${escape(rank.name)} · ${escape(r.xp)} XP · 🔥 ${escape(r.streak)} weeks</p><p>${escape(targets.join(' · ')||'No unlock target')} · Outside ${escape(r.missions)}/3</p><div class="actions"><button type="button" data-pulse-athlete="${escape(r.athlete_id)}" data-pulse-action="dictate">Dictate Blueprint</button><button type="button" class="secondary" data-pulse-athlete="${escape(r.athlete_id)}" data-pulse-action="guide">Open / share guide</button></div></article>`}).join(''):'<p>No athletes on this roster.</p>';}
 catch(e){if(root.isConnected)root.textContent='Accountability pulse unavailable: '+explain(e);}
}
function bindRoster() {
  bindShare();
  listen('roster-login','click', () => openCoachPin());
  if (!isCoach()) return;
  bindRosterRecords();
  bindBlueprintBuilder();
  listen('roster-blueprint-guide','click',()=>openBlueprintGuide());
  listen('dictate-coach-homework','click',event=>dictateInto($('coach-homework-form')?.elements.assignment,event.currentTarget));
  $('coach-homework-form')?.addEventListener('submit',async event=>{
    event.preventDefault();
    const form=event.currentTarget,button=$('save-coach-homework'),status=$('coach-homework-status'),athleteId=form.dataset.athlete;
    if(!isCoach()||!athleteId||!coached().some(item=>item.id===athleteId))return announce('Choose an athlete from your roster before assigning homework.');
    const assignment=form.elements.assignment.value.trim();
    const options=assignment?[{label:'This week',movement:assignment}]:[];
    if(!assignment)return announce('Enter or dictate the weekly homework assignment.');
    button.disabled=true;if(status)status.textContent='Saving…';
    try{
      const values={due_on:form.elements.due_on.value,options,assigned_at:new Date().toISOString(),selected_option:null,study_exercise:null,study_response:null,favorite_movement:null,athlete_ideas:null,submitted_at:null,homework_agreed:false,homework_agreed_at:null,homework_photo_path:null};
      if(form.dataset.assignment){
        await get(db.from('grit_homework_assignments').update(values).eq('id',form.dataset.assignment).eq('athlete_id',athleteId).select('id').single());
      } else {
        const row=await get(db.from('grit_homework_assignments').insert({athlete_id:athleteId,...values}).select('id').single());
        form.dataset.assignment=row.id;
      }
      if(status)status.textContent='Homework saved for '+(coached().find(item=>item.id===athleteId)?.display_name||'this athlete')+'.';
      announce('Athlete homework saved.');
    }catch(error){if(status)status.textContent=explain(error);announce(explain(error));}
    finally{if(button.isConnected)button.disabled=false;}
  });
  listen('remove-coach-homework','click',async event=>{
    const button=event.currentTarget,form=$('coach-homework-form'),athleteId=form?.dataset.athlete;
    if(!isCoach()||!athleteId||!coached().some(item=>item.id===athleteId))return announce('Choose an athlete from your roster before removing homework.');
    const athlete=coached().find(item=>item.id===athleteId);
    if(!window.confirm(`Remove all assigned homework for ${athlete.display_name}? This clears older assignments too.`))return;
    button.disabled=true;
    try{
      await get(db.from('grit_homework_assignments').delete().eq('athlete_id',athleteId));
      delete form.dataset.assignment;form.reset();form.elements.due_on.value=today(7);
      if($('coach-homework-status'))$('coach-homework-status').textContent='No homework assigned.';
      announce('Homework removed for '+athlete.display_name+'.');
    }catch(error){announce(explain(error));}
    finally{if(button.isConnected)button.disabled=false;}
  });
  listen('roster-assigned-plans','click',async event=>{
    const movementButton=event.target.closest('[data-remove-assigned-movement]');
    if(movementButton){
      const athleteId=$('roster-assigned-plans')?.dataset.athlete,planId=movementButton.dataset.trainingId,step=Number(movementButton.dataset.step);
      if(!athleteId||!coached().some(item=>item.id===athleteId)||!planId||!Number.isInteger(step))return announce('Choose a roster athlete before removing a movement.');
      if(!window.confirm('Remove this movement from the athlete’s assigned workout?'))return;
      movementButton.disabled=true;
      try{
        const plan=await get(db.from('grit_training').select('exercises').eq('id',planId).eq('athlete_id',athleteId).single());
        const exercises=Array.isArray(plan.exercises)?[...plan.exercises]:[];
        if(exercises.length<=1||!exercises[step])throw new Error('Keep at least one movement in the workout.');
        const [removed]=exercises.splice(step,1);
        if(removed.minutes){
          const recipient=exercises.find(ex=>ex.section===removed.section&&ex.minutes)||exercises.find(ex=>ex.minutes);
          if(recipient)recipient.minutes=Number(recipient.minutes||0)+Number(removed.minutes);
        }
        await get(db.from('grit_training').update({exercises}).eq('id',planId).eq('athlete_id',athleteId).select('id').single());
        await showRosterPlans(athleteId);
        announce(`${removed.name||'Movement'} removed from the assigned workout.`);
      }catch(error){if(movementButton.isConnected){movementButton.disabled=false;announce(explain(error));}}
      return;
    }
    const button=event.target.closest('[data-remove-training]');
    if(!button)return;
    const athleteId=$('roster-assigned-plans')?.dataset.athlete;
    const planId=button.dataset.removeTraining;
    if(!athleteId||!coached().some(item=>item.id===athleteId)||!planId)return announce('Choose a roster athlete before removing a workout.');
    if(!window.confirm(`Remove “${button.dataset.trainingTitle||'this workout'}” from the athlete’s training plan?`))return;
    button.disabled=true;
    try{
      await get(db.from('grit_training').delete().eq('id',planId).eq('athlete_id',athleteId).select('id').single());
      await showRosterPlans(athleteId);
      announce('Workout removed from the athlete’s assigned training.');
    }catch(error){if(button.isConnected){button.disabled=false;announce(explain(error));}}
  });
  const coach = user?.id;
  formAction('profile-form', async (data, form) => {
    const display_name = data.name.trim();
    if (!display_name) throw new Error('Enter a display name.');
    const values = { display_name, sport:data.sport.trim(), position:data.position.trim(), grit_motto:data.motto.trim(),
      goals:data.goals.trim(), strengths:data.strengths.trim(), development_focus:data.development_focus.trim(),
      grit_monthly_focus_movement:String(data.grit_monthly_focus_movement||'').trim() };
    let id = data.id;
    if (id) await get(db.from('grit_athletes').update(values).eq('id',id).select('id').single());
    else id = (await get(db.from('grit_athletes').insert({ ...values, coach_id:coach }).select('id').single())).id;
    const file = form.elements.photo.files[0];
    if (file) {
      if (!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a JPEG, PNG, WebP, or HEIC profile photo under 5 MB.');
      const photo = await cleanProfilePhoto(file);
      const storage = db.storage.from('grit-athlete-photos');
      await get(storage.upload(id,photo,{upsert:true,contentType:photo.type,cacheControl:'3600'}));
      await get(db.from('grit_athletes').update({photo_path:id}).eq('id',id).select('id').single());
    }
    selected = id;
    await reloadProfiles();
    if (coach === user?.id && form.isConnected) { render(); announce('Athlete profile saved.'); }
  });
  const editRosterProfile = id => {
    const item = coached().find(a=>a.id===id);
    selected = item?.id || '';
    const form = $('profile-form');
    const fields = form.elements;
    form.reset();
    fields.id.value = item?.id || '';
    for (const [field,key] of [['name','display_name'],['sport','sport'],['position','position'],['motto','grit_motto'],['goals','goals'],['strengths','strengths'],['development_focus','development_focus'],['grit_monthly_focus_movement','grit_monthly_focus_movement']]) fields[field].value = item?.[key] || '';
    fields.photo.value = '';
    $('profile-title').textContent = item?.display_name || 'New athlete';
    $('profile-identity').textContent = [item?.sport,item?.position].filter(Boolean).join(' · ') || 'Sport and position';
    $('profile-motto').textContent = item?.grit_motto || 'Add a personal GRIT motto.';
    const image = $('athlete-photo-preview');
    if (profilePhotoPreviewUrl) URL.revokeObjectURL(profilePhotoPreviewUrl);
    profilePhotoPreviewUrl = '';
    image.dataset.athlete = item?.id || '';
    void profilePhoto(item,image,$('athlete-photo-placeholder'));
    $('roster-open-session').hidden = !item;
    $('roster-open-profile').hidden = !item;
    $('roster-create-workout').hidden = !item;
    $('roster-create-athlete-workout').hidden = !item;
    void loadCoachAthleteDrafts($('coach-athlete-drafts'),item?.id||'');
    void showPrivateNotes(item?.id || '');
    const importedNotes = $('coach-imported-progress-notes');
    if (importedNotes) importedNotes.hidden = !item;
    void showImportedProgressNotes(item?.id || '',$('coach-imported-progress-list'));
    const pastedNotesForm=$('coach-google-notes-form');
    if(pastedNotesForm){pastedNotesForm.dataset.athlete=item?.id||'';pastedNotesForm.hidden=!item;pastedNotesForm.reset();pastedNotesForm.elements.note_date.value=today();$('coach-google-notes-status').textContent='';}
    loadRosterRecords(item?.id || '');
    void showRosterPlans(item?.id || '');
    void loadCoachHomework(item?.id || '');
    void showNextSession(item?.id || '',$('roster-next'));
    void loadBlueprintDraft(item?.id || '');
  };
  listen('roster-athlete','change',event => editRosterProfile(event.target.value === '__new' ? '' : event.target.value));
  listen('roster-pulse-list','click',event=>{const action=event.target.closest('[data-pulse-athlete]');if(!action)return;const athlete=coached().find(a=>a.id===action.dataset.pulseAthlete);if(!athlete)return;editRosterProfile(athlete.id);$('roster-athlete').value=athlete.id;if(action.dataset.pulseAction==='guide'){openBlueprintGuide();return;}document.querySelector('.blueprint-builder').open=true;dictateInto($('blueprint-form').elements.notes,$('blueprint-dictate'));});
  void loadRosterPulse();
  ['roster-create-workout','roster-create-athlete-workout'].forEach(buttonId=>listen(buttonId,'click',event => {
    const athlete = coached().find(profile => profile.id === selected);
    if (!athlete) { event.preventDefault(); return announce('Choose an athlete before building a workout.'); }
    event.preventDefault();
    selected = athlete.id;
    workoutAthleteIntent = athlete.id;
    lastSavedPlan = null;
    location.hash='#program';
    startCommandVoice('workout');
  }));
  editRosterProfile(coached().some(a=>a.id===selected) ? selected : coached()[0]?.id || '');
  listen('athlete-photo-preview','error',event => { event.currentTarget.hidden = true; $('athlete-photo-placeholder').hidden = false; });
  listen('profile-form','change',event=>{
    if (event.target.name !== 'photo' || !event.target.files[0]) return;
    const file = event.target.files[0];
    if (!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      event.target.value = '';
      return announce('Choose a JPEG, PNG, WebP, or HEIC profile photo under 5 MB.');
    }
    const image=$('athlete-photo-preview');
    if (profilePhotoPreviewUrl) URL.revokeObjectURL(profilePhotoPreviewUrl);
    profilePhotoPreviewUrl=URL.createObjectURL(file);
    image.src=profilePhotoPreviewUrl; image.hidden=false; $('athlete-photo-placeholder').hidden=true;
  });
  formAction('coach-google-notes-form',async(data,form)=>{
    const id=form.dataset.athlete;
    if(!id||!coached().some(item=>item.id===id))throw new Error('Choose an athlete before saving notes.');
    const body=String(data.body||''),title=String(data.title||'').trim(),noteDate=String(data.note_date||'').trim();
    if(!body.trim()||!title||!noteDate)throw new Error('Add a note date, heading, and note text.');
    await get(db.from('grit_athlete_progress_notes').insert({athlete_id:id,note_date:noteDate,body,
      source_document_id:`coach-paste-${crypto.randomUUID()}`,source_title:title}));
    if(form.isConnected&&form.dataset.athlete===id){form.reset();form.elements.note_date.value=today();form.elements.title.value='GRIT Progress Notes';
      $('coach-google-notes-status').textContent='Saved to the athlete profile and linked family portal.';
      void showImportedProgressNotes(id,$('coach-imported-progress-list'));}
  },message=>{if($('coach-google-notes-status'))$('coach-google-notes-status').textContent=message;});
  listen('enroll-coach-pin','click', enrollCoachPin);
  listen('profile-dictate','click', event => dictateInto($('profile-form').elements.goals, event.currentTarget));
}
function bindCalendar() {
  const coach = user?.id;
  listen('calendar-list','click',event=>{
    const index=event.target.dataset.calendarAthlete;
    if (index==null) return;
    const group=calendarEvents[Number(index)];
    const match=coached().find(a=>a.display_name.trim().toLowerCase()===group?.name.toLowerCase());
    if (match) { selected=match.id; location.hash='#session'; }
  });
  formAction('calendar-form',async(data,form)=>{
    if (!data.client.trim().endsWith('.apps.googleusercontent.com')) throw new Error('Enter a Google web OAuth client ID.');
    const events=await calendarConnect(data.client.trim(),data.calendar.trim());
    if (coach!==user?.id||!form.isConnected) return;
    calendarEvents=events;
    $('calendar-list').innerHTML=calendarMarkup();
    announce(events.length?'Upcoming individual sessions loaded.':'No individual GRIT sessions in the next seven days.');
  });
}
function validPlan() {
  return preview.length && preview.every(item => item.scheduled_on && item.title.trim() && item.exercises.length > 0 &&
    item.exercises.every(step => step.reps.trim() && (!step.reviewRequired || step.cue.trim()) && Number.isInteger(step.sets) && step.sets >= 1 &&
      step.sets <= 10 && Number.isInteger(step.rest) && step.rest >= 0 && step.rest <= 600));
}
function bindProgram() {
  if (!isCoach()) {
    bindTrainingRequests();
    if (isAthlete()) { void loadAthleteHomework(profiles[0]?.id); void loadAthleteSessionSelfScore(profiles[0]?.id,$('athlete-session-self-score')); }
    return;
  }
  void loadCoachProgramTemplates();
  for(const button of document.querySelectorAll('[data-training-path]')) button.addEventListener('click',()=>{
    const drawer=button.closest('.training-more-tools'); if(drawer) drawer.open=true;
    $('custom-builder').hidden=button.dataset.trainingPath!=='custom';
    $('generator-disclosure').open=true;
    $('program-template-studio').hidden=button.dataset.trainingPath!=='templates';
    const target=button.dataset.trainingPath==='custom'?$('custom-builder'):
      button.dataset.trainingPath==='templates'?$('program-template-studio'):$('generator-disclosure');
    target?.scrollIntoView({block:'start',behavior:'smooth'});
  });
  const customForm=$('custom-workout-form');
  customForm?.addEventListener('change',event=>{
    const select=event.target.closest('[data-builder-slot]');
    if(!select)return;
    const preview=customForm.querySelector(`[data-builder-preview="${select.dataset.builderSlot}"]`);
    const exercise=workoutPicker.find(item=>item.name===select.value);
    if(!preview)return;
    preview.innerHTML=exercise?`${movementWhy(exercise)}<small>Equipment · ${escape(exercise.equipment||'Coach choice')}</small>`:'Choose a movement to see its coaching note.';
  });
  formAction('custom-workout-form',(data)=>{
    const athlete=coached().find(item=>item.id===data.athlete);
    if(!athlete) throw new Error('Choose an athlete from your roster.');
    const slots=[
      ['stretch','Stretch',2,'30 sec',45],['core','Core',3,'8',45],['main_lift','Main lift',3,'8',75],
      ['agility','Agility',3,'4 each side',75],['speed','Speed',4,'10 yards',90],
    ];
    const selectedExercises=slots.flatMap(([key,section,sets,reps,rest])=>{
      const exercise=workoutPicker.find(item=>item.name===data[key]);
      return exercise?[{...exercise,section,sets,reps,rest,cue:exercise.reviewRequired?'':exercise.cue}]:[];
    });
    if(!selectedExercises.length) throw new Error('Choose at least one movement to start the draft.');
    preview=[{scheduled_on:data.scheduled_on,title:data.title.trim(),exercises:selectedExercises}];
    planOwner=athlete.id; selected=athlete.id; injuryReviewRequired=false;
    $('plan-preview').innerHTML=editablePlan();
    $('plan-for').textContent='Custom draft for '+athlete.display_name+'. Review each prescription and adjust it to the athlete before saving.';
    $('publish-plan').disabled=true; $('print-plan').disabled=true;
    $('view-workout-draft').hidden=true;
    $('generator-disclosure').open=false;
    $('workout-review').scrollIntoView({block:'start',behavior:'smooth'});
    announce('Flexible workout draft opened. Review the movements and prescriptions before saving.');
  });
  const setup = $('plan-form');
  let injuryReviewRequired = false;
  const updateAssignment = () => {
    $('publish-plan').disabled = !isCoach() || !planOwner || !validPlan() ||
      (injuryReviewRequired && !$('confirm-injury-review').checked);
    $('print-plan').disabled = !validPlan();
    const weeks=Number(setup.elements.weeks.value),frequency=Number(setup.elements.frequency.value);
    $('save-program-template').hidden=preview.length<=1;
    $('save-program-template').disabled=!isCoach()||!validPlan()||weeks<4||weeks>8||preview.length!==weeks*frequency;
  };
  formAction('program-template-apply-form',async(data,form)=>{
    if(!isCoach())throw new Error('Only a coach can load program templates.');
    const row=programTemplateRows.find(item=>item.id===data.template);
    const athlete=coached().find(item=>item.id===data.athlete);
    if(!row||!Array.isArray(row.plan)||!row.plan.length)throw new Error('Choose a saved program template.');
    if(!athlete)throw new Error('Choose an athlete from your roster.');
    const oldStart=new Date(row.plan[0].scheduled_on+'T12:00:00Z'),newStart=new Date(data.start+'T12:00:00Z');
    if(!Number.isFinite(+oldStart)||!Number.isFinite(+newStart))throw new Error('Choose a valid first session date.');
    const offset=Math.round((newStart-oldStart)/86400000);
    preview=JSON.parse(JSON.stringify(row.plan)).map(item=>{
      const date=new Date(item.scheduled_on+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+offset);
      return {...item,scheduled_on:date.toISOString().slice(0,10)};
    });
    planOwner=athlete.id;selected=athlete.id;workoutAthleteIntent='';
    setup.elements.athlete.value=athlete.id;setup.elements.start.value=data.start;
    setup.elements.weeks.value=String(row.weeks);setup.elements.frequency.value=String(row.sessions_per_week);
    setup.elements.focus.value=row.focus;setup.elements.sport.value=row.sport;setup.elements.phase.value=row.program_phase;
    setup.elements.program_title.value=row.template_name;
    injuryReviewRequired=false;$('injury-review-gate').hidden=true;$('injury-notes').value='';$('injury-area').value='';$('confirm-injury-review').checked=false;
    $('plan-preview').innerHTML=editablePlan();$('generator-disclosure').open=true;
    $('plan-for').textContent=`Template “${row.template_name}” for ${athlete.display_name}. Review all sessions, prescriptions and cues before assigning.`;
    updateAssignment();
    $('workout-review').scrollIntoView({block:'start',behavior:'smooth'});
    if(form.isConnected)form.elements.template.value=row.id;
    announce('Template loaded for '+athlete.display_name+'. Review and adjust every session before saving.');
  });
  listen('save-program-template','click',async event=>{
    const button=event.currentTarget;
    if(button.disabled||!isCoach()||!validPlan())return;
    const weeks=Number(setup.elements.weeks.value),frequency=Number(setup.elements.frequency.value);
    if(weeks<4||weeks>8||preview.length!==weeks*frequency)return announce('Reusable templates must contain a complete 4–8 week block.');
    button.disabled=true;
    const plan=preview.map(({id,athlete_id,...item})=>item);
    try {
      await get(db.from('grit_program_templates').insert({coach_id:user.id,template_name:setup.elements.program_title.value.trim()||'GRIT Performance Block',
        program_phase:setup.elements.phase.value,sport:setup.elements.sport.value,focus:setup.elements.focus.value,weeks,sessions_per_week:frequency,plan}).select('id').single());
      await loadCoachProgramTemplates();
      announce('Reusable '+weeks+'-week template saved privately to your coach account.');
    } catch(error) {announce(explain(error));}
    finally {if(button.isConnected)updateAssignment();}
  });
  listen('confirm-injury-review','change',updateAssignment);
  const updateInjuryReview = () => {
    const note = $('injury-notes').value.trim();
    const area = $('injury-area').value;
    $('injury-review-text').textContent = [area ? `Area to review: ${area}.` : '',note].filter(Boolean).join(' ');
    $('confirm-injury-review').checked = false;
    injuryReviewRequired = Boolean(note || area);
    $('injury-review-gate').hidden = !injuryReviewRequired || !preview.length;
    updateAssignment();
  };
  listen('injury-notes','input',updateInjuryReview);
  listen('injury-area','change',updateInjuryReview);
  const showGoal = () => {
    selected = $('plan-athlete').value;
    const profile = coached().find(a => a.id === selected);
    const goal = profile?.goals;
    $('training-goal').textContent = goal ? 'Athlete goals · ' + goal : '';
    $('program-athlete-name').textContent=profile?.display_name||'Select an athlete';
    $('program-athlete-meta').textContent=profile?[profile.sport,profile.position,profile.age?`Age ${profile.age}`:''].filter(Boolean).join(' · '):'Sport, position and athlete profile';
    const athleteImage=$('program-athlete-photo');athleteImage.dataset.athlete=profile?.id||'';
    void profilePhoto(profile,athleteImage,$('program-athlete-photo-placeholder'));
    $('review-athlete-name').textContent=profile?.display_name||'Select an athlete';
    $('review-athlete-meta').textContent=profile?[profile.sport,profile.position,programPhaseNames[setup.elements.phase.value],`${setup.elements.weeks.value} weeks`].filter(Boolean).join(' · '):'Sport · phase · program length';
    const reviewPhoto=$('review-athlete-photo');reviewPhoto.dataset.athlete=profile?.id||'';
    void profilePhoto(profile,reviewPhoto,$('review-athlete-photo-placeholder'));
    if (profile) {
      const sport = [...setup.elements.sport.options].find(option => option.value.toLowerCase() === (profile.sport || '').toLowerCase());
      if (sport) setup.elements.sport.value = sport.value;
      setup.elements.position.value = (profile.position || '').slice(0,80);
      setup.elements.development.value = (profile.development_focus || profile.goals || '').slice(0,120);
    }
  };
  const intentProfile = coached().find(a=>a.id===workoutAthleteIntent);
  if (intentProfile) setup.elements.athlete.value = intentProfile.id;
  showGoal();
  if (intentProfile) {
    $('brief-athlete-status').hidden=false;
    $('brief-athlete-status').textContent='Workout athlete locked to '+intentProfile.display_name+'. Dictate the focus and details; you do not need to repeat their name.';
    if (!pendingVoiceWorkoutText && !$('workout-brief').value) $('workout-brief').value='Workout for '+intentProfile.display_name+'. ';
  } else $('brief-athlete-status').hidden=true;
  listen('plan-athlete', 'change', () => {
    if ($('plan-athlete').value !== workoutAthleteIntent) workoutAthleteIntent='';
    showGoal();
  });
  listen('plan-form','change',event=>{
    if(['phase','weeks','sport','position'].includes(event.target.name)){
      const profile=coached().find(a=>a.id===$('plan-athlete').value);
      $('review-athlete-meta').textContent=profile?[profile.sport,profile.position,programPhaseNames[setup.elements.phase.value],`${setup.elements.weeks.value} weeks`].filter(Boolean).join(' · '):'Sport · phase · program length';
    }
  });
  const briefMode=$('brief-mode'), briefArea=$('brief-input-area');
  listen('brief-mode','change',()=>{briefArea.hidden=!briefMode.value; if(briefMode.value==='type') $('workout-brief').focus();});
  listen('dictate-brief','click', event => { if(briefMode.value!=='dictate'){briefMode.value='dictate';briefArea.hidden=false;} dictateInto($('workout-brief'), event.currentTarget); });
  const applyBrief = () => {
    const text = $('workout-brief').value;
    const settings = workoutBrief(text.replace(/-/g,' '));
    const timed = timedBrief(text,coached());
    for (const [key, value] of Object.entries(settings)) setup.elements[key].value = value;
    if (timed.focus) setup.elements.focus.value = timed.focus;
    if (timed.sport) setup.elements.sport.value = timed.sport;
    if (timed.development) setup.elements.development.value = timed.development;
    if (timed.equipment) setup.elements.equipment.value = timed.equipment;
    if (timed.home) setup.elements.location.value = 'home';
    else if (timed.location) setup.elements.location.value = timed.location;
    if (timed.intensity) setup.elements.intensity.value = timed.intensity;
    if (timed.workload) setup.elements.workload.value = timed.workload;
    if (timed.recovery) setup.elements.recovery.value = timed.recovery;
    if (timed.tomorrow) setup.elements.start.value = today(1);
    setup.elements.time.value = '';
    const spokenFocus=Object.entries({hamstrings:/hamstring/i,glutes:/glute/i,quads:/quad/i,core:/core/i,upper_back:/upper back|lats/i,shoulders:/shoulder|rotator cuff/i}).find(([,pattern])=>pattern.test(text));
    if(spokenFocus) setup.elements.focus_group.value=spokenFocus[0];
    const athleteId = workoutAthleteIntent || timed.athlete;
    if (athleteId) {
      $('plan-athlete').value = athleteId;
      showGoal();
    }
    if (workoutAthleteIntent) timed.ambiguous=false;
    if (timed.focus) setup.elements.focus.value = timed.focus;
    if (timed.rotation) setup.elements.focus.value = 'rotation';
    else if (timed.drive) setup.elements.focus.value = 'legdrive';
    if (timed.caution || timed.recovery === 'low' || timed.workload === 'high') {
      setup.elements.backFriendly.checked = true;
      if (!timed.intensity) setup.elements.intensity.value = 'low';
    }
    return timed;
  };
  listen('apply-brief','click', () => {
    const timed = applyBrief();
    announce(timed.ambiguous ? 'More than one roster match. Choose the athlete before assigning.' :
      'Brief applied to the workout settings. Review the selections, then generate.');
  });
  listen('generate-brief','click', () => {
    const text = $('workout-brief').value.trim();
    if (!text) return announce('Dictate or type a workout brief first.');
    const bill = invoiceDraft(text);
    if (bill) {
      const invoice = $('voice-invoice-form');
      if (!invoice) return announce('Sign in as a coach to draft an invoice.');
      invoice.reset();
      invoice.elements.athlete.value = timedBrief(text,coached()).athlete || '';
      invoice.elements.amount.value = bill.amount;
      const date = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
      if (date) invoice.elements.session_on.value = date;
      invoice.hidden = false;
      invoice.scrollIntoView({block:'nearest'});
      return;
    }
    const noteCommand = /\b(?:add|save|write|record|log)\s+(?:a\s+)?(?:private\s+)?(?:(?:progress|coach(?:ing)?)\s+)?notes?\s+(?:for|about|on)\b/i;
    if (noteCommand.test(text)) {
      const form = $('voice-note-form');
      if (!form) return announce('Sign in as a coach to save private progress notes.');
      const match = timedBrief(text,coached());
      const athlete = coached().find(item => item.id === match.athlete);
      let note = text.slice(text.search(noteCommand)).replace(noteCommand,'').trimStart();
      if (athlete && note.toLowerCase().startsWith(athlete.display_name.toLowerCase())) {
        note = note.slice(athlete.display_name.length).replace(/^[\s,:.–-]+/,'');
      }
      form.elements.athlete.value = athlete?.id || '';
      form.elements.note.value = note.trim();
      form.hidden = false;
      announce(athlete ? 'Verify the athlete and choose who can see this note.' : 'Choose the athlete before saving the note.');
      form.scrollIntoView({block:'nearest'});
      return;
    }
    const timed = applyBrief();
    if (timed.ambiguous) return announce('More than one roster match. Choose the athlete, then generate your workout.');
    setup.requestSubmit(setup.querySelector('[name="mode"][value="single"]'));
  });
  listen('view-workout-draft','click',() => $('workout-review').scrollIntoView({block:'start'}));
  listen('cancel-voice-note','click',() => { $('voice-note-form').reset(); $('voice-note-form').hidden = true; });
  listen('dictate-coach-note','click',event=>dictateInto($('voice-note-form').elements.note,event.currentTarget));
  formAction('voice-note-form', async (data,form) => {
    const athlete = coached().find(item => item.id === data.athlete);
    const body = data.note.trim();
    if (!athlete || !body) throw new Error('Choose the athlete and enter a note.');
    const published = data.visibility === 'family';
    if(data.visibility==='athlete_progress') await get(db.from('grit_athlete_progress_notes').insert({athlete_id:athlete.id,note_date:today(),body,
      source_document_id:`dictated-${crypto.randomUUID()}`,source_title:'Dictated coach progress note'}));
    else await get(db.from(published ? 'grit_family_notes' : 'grit_coach_notes').insert({ athlete_id:athlete.id, body }));
    if (form.isConnected) {
      form.reset();
      form.hidden = true;
      $('workout-brief').value = '';
      announce(data.visibility==='athlete_progress' ? 'Progress note saved to the athlete profile and linked family portal.' :
        published ? 'Progress note published to the family portal.' : 'Private coach note saved to the athlete profile.');
    }
  });
  formAction('voice-invoice-form', async (data,form) => {
    await saveInvoice(data.athlete,data);
    if (form.isConnected) { form.reset(); form.hidden = true; announce('Invoice draft saved. Open the athlete’s roster profile to publish it.'); }
  });
  formAction('plan-form', (data, form) => {
    const profile = coached().find(item => item.id === data.athlete);
    const goal = profile?.goals || '';
    const brief = timedBrief($('workout-brief').value);
    const injuryNotes = String(data.injuryNotes || '').trim();
    const settings = { ...data, weeks:+data.weeks, frequency:+data.frequency, age:+data.age, sets:+data.sets,
      backFriendly:data.backFriendly === 'on' || Boolean(data.injuryArea) || brief.caution || /\b(back|lumbar)\b/i.test(injuryNotes), rotation:brief.rotation || data.focus === 'rotation',
      core:brief.core, drive:brief.drive, reps:+data.reps, speedReps:+data.speedReps,
      development:data.development || goal, groups:[], seed:crypto.getRandomValues(new Uint32Array(1))[0] % 1000000,
      position:data.position || profile?.position || '', sport:brief.sport || data.sport };
    if (brief.pain) throw new Error('The brief mentions pain or injury. Review readiness with the appropriate professional before prescribing. Edit the brief after review.');
    const movementGoal=setup.elements.focus_group.selectedOptions[0]?.textContent||'General athletic development';
    preview = data.mode === 'single' ? [makeTimedWorkout({...settings,development:settings.development||movementGoal},data.start)] : makePlan(settings).map((item,index)=>({
      ...item,title:`Week ${Math.floor(index/settings.frequency)+1} · ${data.program_title.trim()||'GRIT Performance Block'}`,
    }));
    if(data.mode==='single') {
      const focusMeta={
        hamstrings:{label:'Hamstrings',exercise:['Single-leg Romanian deadlift','Kickstand Romanian deadlift','Single-leg slider curl'],game:'Bridge hold challenge',reps:'3 rounds · 8 reps each side + 10-second hold · earn 1 point for each clean round',cue:'Keep hips level and ribs down. Earn each round with steady control.'},
        glutes:{label:'Glutes',exercise:['Single-leg glute bridge','Hip thrust','Dumbbell step-up'],game:'Strong finish',reps:'3 rounds · 8 controlled reps each side · earn 1 point for each clean round',cue:'Hold the top position for two seconds without arching the low back.'},
        quads:{label:'Quadriceps',exercise:['Supported split squat','Reverse lunge','Low step-up'],game:'Quiet landing',reps:'3 rounds · 5 step-downs each side · earn 1 point for each quiet landing round',cue:'Keep the knee tracking over the foot and land quietly.'},
        core:{label:'Core',exercise:['Dead bug','Pallof press','Side plank'],game:'No-wobble round',reps:'3 rounds · 6 controlled reps each side · earn 1 point for each steady round',cue:'Keep the trunk steady. Reset if the hips or ribs start to rotate.'},
        upper_back:{label:'Upper back',exercise:['Prone Y raise','Prone W raise','Band row'],game:'Posture lock',reps:'3 rounds · 8 reps + 10-second hold · earn 1 point for each controlled round',cue:'Keep the neck relaxed and shoulder blades controlled.'},
        shoulders:{label:'Shoulders and cuff',exercise:['Prone W raise','Prone Y raise','Band external rotation'],game:'Steady shoulder',reps:'3 rounds · 8 easy reps each side · earn 1 point for each steady round',cue:'Use a light, pain-free range and keep the upper arm close to the body.'},
        full_body:{label:'Full body',exercise:[],game:'GRIT circuit',reps:'3 rounds · 5 clean reps at each station · earn 1 point per clean round',cue:'Keep every rep controlled. The round only counts when the whole sequence stays sharp.'}
      }[data.focus_group]||{label:'Full body',exercise:[],game:'GRIT circuit',reps:'3 rounds · 5 clean reps at each station · earn 1 point per clean round',cue:'Keep every rep controlled and finish the full sequence.'};
      const workout=preview[0]; workout.title=`${focusMeta.label} · GRIT Session`;
      workout.exercises=workout.exercises.map(({minutes,...exercise})=>exercise);
      if(focusMeta.exercise.length){
        const picked=focusMeta.exercise.map(name=>workoutPicker.find(item=>item.name.toLowerCase()===name.toLowerCase())).find(Boolean);
        const index=workout.exercises.findIndex(item=>/main lift|leg drive/i.test(item.section||''));
        if(picked){const focused={...picked,section:`${focusMeta.label} focus`,sets:3,reps:'6 controlled reps each side',rest:60,cue:picked.cue||`Move with control and keep the ${focusMeta.label.toLowerCase()} working.`};if(index>=0)workout.exercises.splice(index,1,focused);else workout.exercises.push(focused);}
      }
      workout.exercises.push({name:focusMeta.game,section:'GRIT GAME · FINISH STRONG',sets:3,reps:focusMeta.reps,rest:45,cue:focusMeta.cue});
    }
    if(data.mode==='single') {
      for(const [field,section] of [['map_stretch','Stretch & prep'],['map_core','Core & rotation'],['map_main','Main lift & leg drive'],['map_speed','Movement, speed & agility']]) {
        const chosen=workoutPicker.find(item=>item.name===data[field]);
        if(!chosen) continue;
        const index=preview[0].exercises.findIndex(item=>item.section===section||(field==='map_main'&&/ focus$/i.test(item.section||'')));
        if(index<0) continue;
        const current=preview[0].exercises[index];
        preview[0].exercises[index]={...current,...chosen,section:current.section,minutes:current.minutes,
          sets:current.sets,reps:current.reps,rest:current.rest,cue:chosen.cue||current.cue};
      }
    }
    planOwner = data.athlete;
    $('print-plan').disabled = false;
    $('plan-preview').innerHTML = (preview[0]?.brief ? `<p class="field-help">${escape(preview[0].brief)}</p>` : '') + editablePlan();
    injuryReviewRequired = Boolean(injuryNotes || data.injuryArea);
    $('injury-review-gate').hidden = !injuryReviewRequired;
    $('injury-review-text').textContent = [data.injuryArea ? `Area to review: ${data.injuryArea}.` : '',injuryNotes].filter(Boolean).join(' ');
    $('confirm-injury-review').checked = false;
    showGoal();
    updateAssignment();
    $('plan-for').textContent = planOwner ? 'Assign to ' + coached().find(a => a.id === planOwner)?.display_name :
      'Generate and print a workout without signing in. Select an athlete before generating to assign it.';
    announce(preview.length === 1 ? 'Workout generated.' : preview.length + ' sessions generated.');
    $('view-workout-draft').hidden = false;
    if (data.mode === 'single' || matchMedia('(min-width:701px)').matches) $('workout-review').scrollIntoView({ block:'start' });
  });
  listen('plan-preview', 'input', event => {
    const input = event.target;
    const item = preview[Number(input.dataset.period)];
    if (!item) return;
    if (input.dataset.field) {
      item[input.dataset.field] = input.value;
      input.closest('details').querySelector('summary').textContent = item.scheduled_on + ' · ' + item.title;
    } else if (input.dataset.exercise) {
      const field = input.dataset.exercise;
      const step = item.exercises[Number(input.dataset.step)];
      step[field] = input.type === 'number' ? input.valueAsNumber : input.value;
    }
    updateAssignment();
  });
  listen('plan-preview','click', event => {
    const button = event.target.closest('[data-dictate-cue]');
    if (button) dictateInto(button.closest('.exercise-edit').querySelector('textarea'), button);
    const add = event.target.closest('[data-add-vault]');
    if (add) {
      const index = Number(add.dataset.addVault);
      const choice = add.closest('details').querySelector('[data-vault-pick]').value;
      const exercise = choice === '' ? null : workoutPicker[Number(choice)];
      if (!exercise) return announce('Choose an exercise first.');
      const item = preview[index];
      if (item.exercises.some(existing => existing.name === exercise.name)) return announce('That exercise is already in this workout.');
      item.exercises.push({ ...exercise, sets:1, reps:'', rest:60, cue:exercise.reviewRequired ? '' : exercise.cue });
      $('plan-preview').innerHTML = editablePlan(index);
      $('plan-preview').querySelector('details[open] .exercise-edit:nth-last-child(2) input[data-exercise=reps]')?.focus();
      updateAssignment();
      announce(exercise.name + ' added. Enter the prescription before printing or assigning.');
      return;
    }
    const remove = event.target.closest('[data-remove-exercise]');
    if (!remove) return;
    const index = Number(remove.dataset.period);
    const item = preview[index];
    if (!item || item.exercises.length <= 1) return;
    const [exercise] = item.exercises.splice(Number(remove.dataset.step), 1);
    if (exercise.minutes) {
      const remaining = item.exercises.find(step => step.section === exercise.section) || item.exercises.find(step => step.minutes);
      if (remaining) remaining.minutes += exercise.minutes;
    }
    $('plan-preview').innerHTML = editablePlan(index);
    $('plan-preview').querySelector('details[open] summary')?.focus();
    updateAssignment();
    announce(exercise.name + ' removed from this workout.');
  });
  listen('print-plan','click', () => {
    if (!validPlan()) return announce('Complete each prescription and add cues for coach-review exercises before printing.');
    $('print-workout')?.remove();
    const sheet = document.createElement('section');
    sheet.id = 'print-workout';
    const athlete=coached().find(a=>a.id===planOwner);
    sheet.innerHTML = `<h1>GRIT · ${escape(athlete?.display_name||'Workout plan')}</h1><p>${escape(athlete?.sport||'')} · ${escape(programPhaseNames[setup.elements.phase.value]||'Training plan')} · ${setup.elements.weeks.value} weeks</p>` + preview.map(item =>
      `<section><h2>${escape(item.scheduled_on)} · ${escape(item.title)}</h2>${exerciseRows(item.exercises)}</section>`).join('');
    document.body.append(sheet);
    window.addEventListener('afterprint', () => sheet.remove(), { once:true });
    window.print();
  });
  listen('publish-plan', 'click', async event => {
    const button = event.currentTarget;
    if (!isCoach() || !planOwner || !preview.length) return;
    if (!validPlan()) {
      announce('Complete each date, title and prescription, including cues for coach-review exercises. Sets must be 1–10 and rest 0–600 seconds.'); return;
    }
    button.disabled = true;
    const owner = planOwner;
    // Keep the same IDs for a retry if the network drops during assignment.
    const selectedPillars=[...document.querySelectorAll('[data-workout-pillar]:checked')].map(input=>input.value);
    const rows = preview.map(item => {
      const {brief, ...workout} = item;
      workout.exercises=(workout.exercises||[]).map((exercise,index)=>{const {target_pillars,...rest}=exercise;return index===0&&selectedPillars.length?{...rest,target_pillars:selectedPillars}:rest;});
      const briefText = String(item.brief_text ?? brief ?? '').trim().slice(0, 240);
      return {
        ...workout,
        brief_text: briefText || null,
        id: item.id ||= crypto.randomUUID(),
        athlete_id: owner,
      };
    });
    try {
      const saved = await get(db.from('grit_training').upsert(rows, { onConflict:'id' }).select('id'));
      if (!Array.isArray(saved) || saved.length !== rows.length) throw new Error('The database did not confirm every workout. Your draft is still here; try saving again.');
      const athlete=coached().find(item=>item.id===owner);
      if (button.isConnected) {
        lastSavedPlan={athleteId:owner,name:athlete?.display_name||'athlete',count:saved.length};
        preview = []; planOwner = ''; workoutAthleteIntent=''; render();
        announce(saved.length+' workout'+(saved.length===1?'':'s')+' saved for '+(athlete?.display_name||'the athlete')+'.');
      }
    } catch (error) { if (button.isConnected) { button.disabled = false; announce(explain(error)); } }
  });
  if (pendingVoiceWorkoutText) {
    $('workout-brief').value=pendingVoiceWorkoutText;
    pendingVoiceWorkoutText='';
    setTimeout(()=>{ if ($('generate-brief')?.isConnected) $('generate-brief').click(); },80);
  }
}
function formatRunClock(milliseconds, decimals=false) {
  const value=Math.max(0,milliseconds), minutes=Math.floor(value/60000), seconds=(value%60000)/1000;
  return `${String(minutes).padStart(2,'0')}:${decimals?seconds.toFixed(1).padStart(4,'0'):String(Math.floor(seconds)).padStart(2,'0')}`;
}
function playGritRunCue() {
  try {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(Audio){const context=new Audio();context.resume();[880,1046,1318].forEach((frequency,index)=>{
      const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime+index*.15;
      oscillator.frequency.value=frequency;oscillator.type='triangle';gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.24,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+.13);
      oscillator.connect(gain);gain.connect(context.destination);oscillator.start(start);oscillator.stop(start+.14);
    });setTimeout(()=>context.close(),900);}
  } catch {}
  try {if(window.speechSynthesis&&window.SpeechSynthesisUtterance){window.speechSynthesis.cancel();const cue=new SpeechSynthesisUtterance('GRIT RUN!');cue.rate=.8;cue.pitch=.8;window.speechSynthesis.speak(cue);}} catch {}
}
function runAthleteForPanel() {
  if(isCoach()){
    const id=$('grit-run-panel')?.dataset.mode==='session'?$('score-athlete')?.value:$('grit-run-athlete')?.value;
    return coached().find(item=>item.id===id)||null;
  }
  return isAthlete()?profiles.find(item=>item.id===selected)||profiles[0]||null:null;
}
function paintGritRun() {
  const running=gritRun.status==='running';
  if(running){gritRun.elapsedMs=Math.min(gritRun.duration*1000,Date.now()-Date.parse(gritRun.startedAt));if(gritRun.elapsedMs>=gritRun.duration*1000){void finishGritRun(true);}}
  const remaining=running?Math.max(0,gritRun.duration*1000-gritRun.elapsedMs):
    gritRun.status==='complete'||gritRun.status==='stopped'?gritRun.elapsedMs:Number($('grit-run-duration')?.value||gritRun.duration)*1000;
  const readout=$('grit-run-readout');if(readout)readout.textContent=formatRunClock(remaining,!running&&gritRun.status==='stopped');
  const state=$('grit-run-state');if(state)state.textContent=running?'GO':gritRun.status==='complete'?'COMPLETE':gritRun.status==='stopped'?'STOPPED':'READY';
  const start=$('grit-run-start'),stop=$('grit-run-stop');
  if(start){start.disabled=running||!runAthleteForPanel();start.textContent=gritRun.status==='complete'||gritRun.status==='stopped'?'Run again':'Start GRIT Run';}
  if(stop)stop.disabled=!running;
  for(const id of ['grit-run-name','grit-run-duration','grit-run-athlete'])if($(id))$(id).disabled=running;
  const panel=$('grit-run-panel');if(panel)panel.classList.toggle('is-running',running);
  const athlete=runAthleteForPanel(),label=$('grit-run-athlete-label');
  if(label&&athlete)label.textContent=`${athlete.display_name} · ${[athlete.sport,athlete.position].filter(Boolean).join(' · ')}`;
}
async function loadGritRunLeaderboard() {
  const list=$('grit-run-leaderboard'),title=$('grit-run-leaderboard-title');if(!list)return;
  const panel=$('grit-run-panel'),profile=isCoach()?coached().find(item=>item.id===($('grit-run-athlete')?.value||$('score-athlete')?.value)):profiles.find(item=>item.id===selected)||profiles[0];
  const coachId=isCoach()?user?.id:profile?.coach_id,runName=String($('grit-run-name')?.value||gritRun.runName||'GRIT Run').trim().slice(0,100),duration=Number($('grit-run-duration')?.value||gritRun.duration||30);
  if(title)title.textContent=`${runName||'GRIT Run'} · ${duration} seconds`;
  if(!user||!coachId){list.innerHTML='<li>Sign in to view this GRIT leaderboard.</li>';return;}
  const requestKey=[user.id,coachId,runName,duration].join('|');list.dataset.request=requestKey;list.innerHTML='<li>Loading best completed runs…</li>';
  try{
    const rows=await get(db.from('grit_run_results').select('athlete_name,elapsed_ms,recorded_at').eq('coach_id',coachId).eq('run_name',runName||'GRIT Run')
      .eq('duration_seconds',duration).eq('completed',true).order('elapsed_ms',{ascending:true}).order('recorded_at',{ascending:true}).limit(10));
    if(!list.isConnected||list.dataset.request!==requestKey)return;
    list.innerHTML=rows.length?rows.map((row,index)=>`<li class="grit-run-rank"><span class="grit-run-rank-number">${String(index+1).padStart(2,'0')}</span><strong>${escape(row.athlete_name)}</strong><b>${(row.elapsed_ms/1000).toFixed(1)}s</b></li>`).join(''):'<li>No completed times yet. First run sets the pace.</li>';
  }catch(error){if(list.isConnected&&list.dataset.request===requestKey)list.innerHTML=`<li>Leaderboard is unavailable. ${escape(explain(error))}</li>`;}
}
function syncGritRunDisplay() {
  if(!isCoach())return;
  const athlete=coached().find(item=>item.id===gritRun.athleteId);
  const update={grit_run_name:gritRun.runName,grit_run_duration:gritRun.duration,grit_run_status:gritRun.status,
    grit_run_started_at:gritRun.startedAt,grit_run_elapsed_ms:gritRun.elapsedMs,athlete_name:athlete?.display_name||displayIdentity.athlete_name||''};
  displayIdentity={...displayIdentity,...update};paintClock({...timer,...displayIdentity});channel?.postMessage({...timer,...displayIdentity});
  if(pairing){const token=pairing;writes=writes.catch(()=>{}).then(async()=>{if(pairing===token)await get(db.from('grit_display').update(update).eq('token',token).select('token').single());})
    .catch(error=>{if(pairing===token&&$('pair-status'))$('pair-status').textContent='GRIT Run could not sync to the TV. '+explain(error);});}
}
async function finishGritRun(completed) {
  if(gritRun.status!=='running')return;
  const athlete=coached().find(item=>item.id===gritRun.athleteId)||profiles.find(item=>item.id===gritRun.athleteId);
  const runName=gritRun.runName,duration=gritRun.duration,startedAt=gritRun.startedAt;
  gritRun.elapsedMs=completed?duration*1000:Math.max(0,Math.min(duration*1000,Date.now()-Date.parse(startedAt)));
  gritRun.status=completed?'complete':'stopped';gritRun.completed=completed;
  paintGritRun();syncGritRunDisplay();
  const result=$('grit-run-result');if(result)result.textContent=completed?`Finished in ${(gritRun.elapsedMs/1000).toFixed(1)} seconds. Time saved to the ${runName} leaderboard.`:`Attempt saved: ${(gritRun.elapsedMs/1000).toFixed(1)} seconds. Complete a full run to enter the leaderboard.`;
  try{
    if(!user||!athlete)throw new Error('The selected athlete is no longer available.');
    await get(db.from('grit_run_results').insert({athlete_id:athlete.id,coach_id:athlete.coach_id,athlete_name:athlete.display_name,
      run_name:runName,duration_seconds:duration,elapsed_ms:gritRun.elapsedMs,completed,started_at:startedAt,recorded_by:user.id}).select('id').single());
    await loadGritRunLeaderboard();
  }catch(error){if(result)result.textContent=`${completed?'Run complete':'Attempt stopped'}, but its record could not be saved. ${explain(error)}`;}
}
function bindGritRun(mode) {
  const panel=$('grit-run-panel');if(!panel)return;
  listen('grit-run-athlete','change',()=>{paintGritRun();void loadGritRunLeaderboard();});
  listen('score-athlete','change',()=>{if(mode==='session'){paintGritRun();void loadGritRunLeaderboard();}});
  listen('grit-run-name','input',()=>void loadGritRunLeaderboard());listen('grit-run-duration','change',()=>{paintGritRun();void loadGritRunLeaderboard();});
  listen('grit-run-start','click',async()=>{
    if(gritRun.status==='running')return;
    const athlete=runAthleteForPanel(),name=String($('grit-run-name')?.value||'').trim().slice(0,100),duration=Number($('grit-run-duration')?.value);
    if(!athlete||!name||![30,45,60].includes(duration))return announce('Choose an athlete, drill name and 30, 45 or 60 seconds.');
    if(isCoach()&&!coached().some(item=>item.id===athlete.id))return announce('Choose an athlete on your GRIT roster.');
    if(isAthlete()&&!profiles.some(item=>item.id===athlete.id))return announce('This athlete profile is not linked to your account.');
    if(isCoach()&&mode!=='session'&&displayIdentity.athlete_name!==athlete.display_name)await syncDisplayIdentity(athlete.id,[]);
    gritRun={status:'running',athleteId:athlete.id,runName:name,duration,startedAt:new Date().toISOString(),elapsedMs:0,completed:false};
    const result=$('grit-run-result');if(result)result.textContent=`${athlete.display_name} · ${name} · ${duration} seconds. Go!`;
    playGritRunCue();paintGritRun();syncGritRunDisplay();
  });
  listen('grit-run-stop','click',()=>void finishGritRun(false));
  paintGritRun();void loadGritRunLeaderboard();
}
function left(state) {
  return state.ends_at ? Math.max(0, Math.ceil((Date.parse(state.ends_at) - Date.now()) / 1000)) : state.seconds;
}
function paintClock(state) {
  if (!state) return;
  const time = left(state);
  const text = String(Math.floor(time / 60)).padStart(2,'0') + ':' + String(time % 60).padStart(2,'0');
  if ($('clock') && $('clock').textContent !== text) $('clock').textContent = text;
  if ($('display-phase')) $('display-phase').textContent = state.phase === 'work' ? 'WORK' : 'REST';
  if ($('display-feedback')) $('display-feedback').textContent = feedbackCopy[state.feedback] || '';
  if ($('display-score-moment')) $('display-score-moment').textContent = state.score_message || '';
  if ($('display-athlete')) $('display-athlete').textContent = state.athlete_name || 'Ready for the next athlete';
  if ($('display-context')) $('display-context').textContent = state.athlete_context || 'GRIT training session';
  if ($('display-session-title')) $('display-session-title').textContent = state.session_title || 'Select an athlete on the Session Floor';
  if ($('display-next')) $('display-next').textContent = state.next_session || 'Next session will appear here';
  const runCard=$('display-grit-run'),runStatus=state.grit_run_status||'idle',runDuration=Number(state.grit_run_duration)||30;
  const runStartedAt=state.grit_run_started_at||'',runElapsed=Number(state.grit_run_elapsed_ms)||0;
  if(runCard){
    const active=runStatus==='running';runCard.classList.toggle('is-running',active);
    if($('display-grit-run-name'))$('display-grit-run-name').textContent=state.grit_run_name||'GRIT Run';
    if($('display-grit-run-athlete'))$('display-grit-run-athlete').textContent=state.athlete_name||'Ready when you are.';
    const millis=runStatus==='complete'?runDuration*1000:runStatus==='stopped'?runElapsed:active?Math.max(0,runDuration*1000-(runElapsed+Math.max(0,Date.now()-Date.parse(runStartedAt)))):runDuration*1000;
    if($('display-grit-run-clock'))$('display-grit-run-clock').textContent=formatRunClock(millis);
    if($('display-grit-run-label'))$('display-grit-run-label').textContent=active?'GRIT RUN · GO':runStatus==='complete'?'GRIT RUN · FINISH':runStatus==='stopped'?'GRIT RUN · ATTEMPT':'GRIT RUN · READY';
    if(active&&displayRunSoundEnabled&&runStartedAt&&lastDisplayRunCue!==runStartedAt){lastDisplayRunCue=runStartedAt;playGritRunCue();}
  }
  const workout = $('display-workout');
  if (workout && Array.isArray(state.workout_display)) {
    const next = JSON.stringify(state.workout_display);
    if (workout.dataset.value !== next) {
      workout.dataset.value = next;
      workout.innerHTML = state.workout_display.length ? state.workout_display.map((exercise,index)=>{
        const prescription = [exercise.sets && `${exercise.sets} sets`, exercise.reps, exercise.rest && `${exercise.rest}s rest`, exercise.minutes && `${exercise.minutes} min`].filter(Boolean).join(' · ');
        return `<li class="${exercise.section==='GRIT GAME · FINISH STRONG'?'tv-grit-game':''}"><span class="tv-workout-index">${String(index+1).padStart(2,'0')}</span><div><strong>${escape(exercise.name)}</strong>${prescription ? `<small>${escape(prescription)}</small>`:''}${exercise.section==='GRIT GAME · FINISH STRONG'&&exercise.cue?`<small class="tv-game-cue">${escape(exercise.cue)}</small>`:''}</div>${exercise.section?`<em>${escape(exercise.section)}</em>`:''}</li>`;
      }).join('') : '<li>No workout assigned yet.</li>';
    }
  }
  const promptState=$('display-prompt-state');
  const prompts=$('display-prompts');
  const stateLabels={opening:'SET AN INTENTION · WHY ARE YOU HERE?',training:'LIVE SESSION · EARN IT',wrapup:'RATE YOURSELF · THEN COMPARE',idle:'READY FOR GRIT'};
  if(promptState)promptState.textContent=stateLabels[state.session_prompt_state]||stateLabels.idle;
  if(prompts&&Array.isArray(state.session_prompts))prompts.innerHTML=state.session_prompts.map(item=>`<li>${escape(item)}</li>`).join('')||'<li>Work the plan. Better than yesterday.</li>';
  const scoreValues = dimensionNames.map(name=>Number(state['score_'+name]));
  const hasScore = Boolean(state.athlete_name) && scoreValues.every(Number.isFinite);
  const bonus=Number(state.score_bonus||0);
  const points = hasScore ? Math.max(0,20+scoreValues.reduce((sum,value)=>sum+value,0)+bonus-Number(state.score_deductions||0)) : 0;
  const scoreMeter=$('display-score-meter');
  if(scoreMeter){scoreMeter.max=50;scoreMeter.value=Math.min(50,points);}
  if($('display-score-total')) $('display-score-total').textContent=hasScore ? `${points} / 50${points>=50?' · TARGET REACHED':''}${points>50?` · +${points-50} EXTRA CREDIT`:''}` : '—';
  if($('display-value-attendance')) $('display-value-attendance').textContent=hasScore?'+20':'—';
  if($('display-value-effort')) $('display-value-effort').textContent=hasScore?`${scoreValues[0]} / 10`:'0 / 10';
  if($('display-value-attitude')) $('display-value-attitude').textContent=hasScore?`${scoreValues[1]} / 10`:'0 / 10';
  if($('display-value-resilience')) $('display-value-resilience').textContent=hasScore?`${scoreValues[2]} / 10`:'0 / 10';
  if($('display-value-bonus')) $('display-value-bonus').textContent=`+${bonus}`;
  if($('display-value-deductions')) $('display-value-deductions').textContent=`${Number(state.score_deductions||0)} off`;
  const photo = $('display-photo'), placeholder = $('display-photo-placeholder');
  if (photo && photo.dataset.src !== (state.athlete_photo_url || '')) {
    photo.dataset.src = state.athlete_photo_url || '';
    photo.hidden = true; if (placeholder) placeholder.hidden = false;
    photo.onload = () => { photo.hidden = false; if (placeholder) placeholder.hidden = true; };
    photo.onerror = () => { photo.hidden = true; if (placeholder) placeholder.hidden = false; };
    photo.src = state.athlete_photo_url || '';
    if (!state.athlete_photo_url) photo.removeAttribute('src');
  }
}
async function adjustPairedDisplayScore(field,delta,button) {
  if(!isCoach()||!Object.hasOwn({score_effort:1,score_attitude:1,score_resilience:1,score_bonus:1,score_deductions:1},field))return;
  const token=displayRead.token;
  const status=$('display-score-control-status');
  if(!token){if(status)status.textContent='Pair the display from Session Floor before adjusting scores.';return;}
  if(button)button.disabled=true;
  displayScoreWrites=displayScoreWrites.catch(()=>{}).then(async()=>{
    const row=await get(db.from('grit_display').select('athlete_name,score_effort,score_attitude,score_resilience,score_bonus,score_deductions,score_max,score_message').eq('token',token).single());
    if(!row?.athlete_name)throw new Error('Choose an athlete on Session Floor before scoring.');
    const isDeduction=field==='score_deductions',minimum=0,maximum=field==='score_bonus'?1000:isDeduction?10000:10;
    const current=Math.max(minimum,Number(row[field])||0),next=Math.max(minimum,Math.min(maximum,current+delta));
    if(next===current){if(status)status.textContent=isDeduction?'No points off to remove.':'That score is already at its limit.';return;}
    const score_message=isDeduction?(delta>0?'−5 · accountability for the choice in this moment.':'+5 restored · keep the next step clear.'):
      field==='score_bonus'?`${delta>0?'+1':'−1'} · encouragement and positive response count.`:
      `${delta>0?'+1':'−1'} · ${field==='score_resilience'?'reset quickly and keep going':field==='score_attitude'?'best effort':'focus and completed work'}.`;
    const update={ [field]:next, score_message };
    const saved=await get(db.from('grit_display').update(update).eq('token',token).select('athlete_name,score_effort,score_attitude,score_resilience,score_bonus,score_deductions,score_max,score_message').single());
    if(displayRead.token!==token)return;
    displayRead.state={...(displayRead.state||{}),...saved};
    paintClock({...timer,...displayRead.state});
    if(status)status.textContent=`${row.athlete_name} · live score updated.`;
  }).catch(error=>{if(status)status.textContent='Score could not be updated. '+explain(error);})
    .finally(()=>{if(button?.isConnected)button.disabled=false;});
  await displayScoreWrites;
}
function setSessionDisplayPrompts(state,prompts){
  const update={session_prompt_state:state,session_prompts:prompts,homework_display:[]};
  displayIdentity={...displayIdentity,...update};
  paintClock({...timer,...displayIdentity});
  channel?.postMessage({...timer,...displayIdentity});
  if(pairing){
    const token=pairing;
    writes=writes.catch(()=>{}).then(async()=>{if(pairing===token)await get(db.from('grit_display').update(update).eq('token',token).select('token').single());})
      .catch(error=>{if(pairing===token&&$('pair-status'))$('pair-status').textContent='TV prompt sync failed. '+explain(error);});
  }
}
let writes = Promise.resolve();
function syncTimer() {
  paintClock(timer);
  channel?.postMessage({ ...timer, ...displayIdentity });
  if (!pairing) return;
  const token = pairing;
  const state = { ...timer };
  writes = writes.catch(() => {}).then(async () => {
    if (pairing !== token) return;
    await get(db.from('grit_display').update(state).eq('token', token).select('token').single());
  }).catch(error => { if ($('pair-status')) $('pair-status').textContent = 'Display sync failed. ' + explain(error); });
}
function pairUI() {
  if (!$('pair')) return;
  $('pair').hidden = Boolean(pairing);
  $('unpair').hidden = !pairing;
  $('tv-link').href = pairing ? '#display/' + pairing : '#display';
  $('pair-status').textContent = pairing ? 'Paired for eight hours. Open the display or copy its link to the TV.' :
    'Open a same-browser display or pair a separate TV.';
}
let sessionStopwatch = { elapsedMs:0, startedAt:null };
function stopwatchElapsedMs() {
  return sessionStopwatch.elapsedMs + (sessionStopwatch.startedAt ? Date.now()-sessionStopwatch.startedAt : 0);
}
function paintSessionStopwatch() {
  const output=$('session-stopwatch-readout');
  if(!output)return;
  const totalSeconds=Math.floor(stopwatchElapsedMs()/1000);
  const hours=Math.floor(totalSeconds/3600),minutes=Math.floor(totalSeconds%3600/60),seconds=totalSeconds%60;
  output.textContent=hours?`${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`:`${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
}
let openWorkout;
const completedMovements = new Map();

function showWorkoutFullscreen(athlete, plan) {
  const dialog = $('workout-fullscreen');
  const profile = coached().find(item => item.id === athlete);
  if (!profile || !plan?.exercises?.length) return;
  const key = JSON.stringify([athlete,plan.scheduled_on,plan.title,plan.exercises.map(item=>item.name)]);
  if (!completedMovements.has(key)) completedMovements.set(key,new Set());
  const completed = completedMovements.get(key);
  openWorkout = { completed,total:plan.exercises.length };
  $('fullscreen-workout-athlete').textContent = profile.display_name;
  $('fullscreen-workout-title').textContent = plan.title;
  $('fullscreen-workout-list').innerHTML = plan.exercises.map((item,index) =>
    `<label class="fullscreen-movement"><input type="checkbox" data-complete="${index}" ${completed.has(index) ? 'checked' : ''}>
    <span><strong>${escape(item.name)}</strong><small>${escape(item.sets)} sets · ${escape(item.reps)} · ${escape(item.rest)} s rest</small>
    ${item.cue ? `<small>${escape(item.cue)}</small>` : ''}${badgeMarkup([item.name,item.section,item.cue].filter(Boolean).join(' '))}</span></label>`).join('');
  $('fullscreen-workout-count').textContent = completed.size + ' of ' + plan.exercises.length + ' completed';
  if (!dialog.open) dialog.showModal();
}
listen('close-workout-fullscreen','click',()=> $('workout-fullscreen').close());
listen('fullscreen-workout-list','change',event => {
  if (!openWorkout || !event.target.matches('[data-complete]')) return;
  const index = Number(event.target.dataset.complete);
  if (event.target.checked) openWorkout.completed.add(index);
  else openWorkout.completed.delete(index);
  $('fullscreen-workout-count').textContent = openWorkout.completed.size + ' of ' + openWorkout.total + ' completed';
});
function bindSessionFlow() {
  paintSessionStopwatch();
  listen('stopwatch-set','click',()=>{
    const minutes=Number($('stopwatch-minutes')?.value),seconds=Number($('stopwatch-seconds')?.value);
    if(!Number.isInteger(minutes)||minutes<0||minutes>999||!Number.isInteger(seconds)||seconds<0||seconds>59)return announce('Set minutes from 0 to 999 and seconds from 0 to 59.');
    sessionStopwatch={elapsedMs:(minutes*60+seconds)*1000,startedAt:null};
    paintSessionStopwatch();
  });
  listen('session-start','click', async () => {
    const athlete=coached().find(item=>item.id===$('score-athlete')?.value);
    if(!athlete)return announce('Choose an athlete before starting the session.');
    if(!liveSessionPlan?.exercises?.length)return announce('Assign the athlete’s exact workout before starting the session.');
    $('score-form')?.dispatchEvent(new CustomEvent('grit-new-session'));
    if(!sessionStopwatch.startedAt)sessionStopwatch.startedAt=Date.now();
    paintSessionStopwatch();
    setSessionDisplayPrompts('opening',['Why are you here?','What are you grateful for?','What are you curious to learn?']);
    announce('Session started. Set an intention, then earn your points through the work.');
  });
  listen('session-pause','click', () => {
    sessionStopwatch.elapsedMs=stopwatchElapsedMs();
    sessionStopwatch.startedAt=null;
    paintSessionStopwatch();
  });
  listen('session-reset','click', () => {
    sessionStopwatch={elapsedMs:0,startedAt:null};
    $('stopwatch-minutes').value='0';$('stopwatch-seconds').value='0';paintSessionStopwatch();
  });
  listen('session-finish','click',()=>{
    sessionStopwatch.elapsedMs=stopwatchElapsedMs();sessionStopwatch.startedAt=null;paintSessionStopwatch();
    setSessionDisplayPrompts('wrapup',['Athlete: rate your session on your GRIT training page, then compare your score with your coach’s.']);
    announce('Session ended. The athlete can rate their own session score and compare it with yours.');
  });
}
function bindSession() {
  if(sessionScoreSyncInterval)clearInterval(sessionScoreSyncInterval);
  bindCalendar();
  bindSessionFlow();
  paintClock(timer);
  $('feedback').value = timer.feedback;
  listen('feedback','change', () => { timer = { ...timer, feedback:$('feedback').value }; syncTimer(); });

  pairUI();
  listen('pair', 'click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    const coach = user?.id;
    try {
      const row = await get(db.from('grit_display').insert({ coach_id:coach, ...timer, ...displayIdentity }).select('token').single());
      if (coach !== user?.id) return;
      pairing = row.token;
      pairUI(); syncTimer();
    } catch (error) { announce(explain(error)); }
    finally { button.disabled = false; }
  });
  listen('unpair', 'click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await get(db.from('grit_display').delete().eq('token', pairing).select('token').single());
      pairing = ''; pairUI(); announce('TV pairing ended.');
    } catch (error) { announce(explain(error)); }
    finally { button.disabled = false; }
  });
  let recordId='';
  let scoreMoment='';
  const scoreBox=$('grit-scores');
  scoreAthlete='';scores=startingScores();scoreDeductions=0;scoreBonus=0;scoreMoment='';
  scoreBox.innerHTML=[
    ['effort','Curious, on task + completes the work',10,1,'Engaged, attentive execution on the assigned focus.'],
    ['attitude','Gave their best',10,1,'Best effort for the day, even when energy is low.'],
    ['resilience','Resilience + elasticity',10,1,'Success or failure, the next step is the same: get up quickly and keep going.'],
  ].map(([name,label,maximum,increment,description])=>`<div class="session-point-row"><div><strong>${label}</strong><small>${description}</small><meter id="meter-${name}" min="0" max="${maximum}" value="0" aria-label="${label} points"></meter></div><div class="session-point-action"><output id="score-${name}">0 / ${maximum}</output><div class="score-adjust-actions"><button class="secondary" type="button" data-adjust-score="${name}" data-delta="-1" aria-label="Remove one ${label} point">−1</button><button class="secondary" type="button" data-adjust-score="${name}" data-delta="1" aria-label="Award ${increment} ${label} points">+${increment}</button></div></div></div>`).join('');
  const componentLimits={effort:10,attitude:10,resilience:10};
  const paintScores=(persist=true)=>{
    const selectedAthlete=Boolean($('score-athlete').value);
    const total=selectedAthlete?Math.max(0,scoreScale.start+totalOf(scores)+scoreBonus-scoreDeductions):0;
    for(const name of dimensionNames){
      const limit=componentLimits[name],output=$('score-'+name),meter=$('meter-'+name),button=scoreBox.querySelector(`[data-adjust-score="${name}"][data-delta="1"]`),removeButton=scoreBox.querySelector(`[data-adjust-score="${name}"][data-delta="-1"]`);
      if(output)output.textContent=`${scores[name]} / ${limit}`;
      if(meter)meter.value=scores[name];
      if(button){button.disabled=!selectedAthlete||scores[name]>=limit;button.textContent=scores[name]>=limit?'Earned':'+1';}
      if(removeButton)removeButton.disabled=!selectedAthlete||scores[name]<=0;
    }
    const bonusOutput=$('score-bonus');if(bonusOutput)bonusOutput.textContent=`${scoreBonus} extra-credit point${scoreBonus===1?'':'s'}`;
    const bonusButton=scoreBox.parentElement?.querySelector('[data-bonus="1"]'),removeBonusButton=scoreBox.parentElement?.querySelector('[data-bonus="-1"]');if(bonusButton)bonusButton.disabled=!selectedAthlete||scoreBonus>=1000;if(removeBonusButton)removeBonusButton.disabled=!selectedAthlete||scoreBonus<=0;
    const deductionOutput=$('score-deductions');if(deductionOutput)deductionOutput.textContent=`${scoreDeductions} points off`;
    const deductionButton=scoreBox.parentElement?.querySelector('[data-deduct="5"]'),undoDeductionButton=scoreBox.parentElement?.querySelector('[data-deduct="-5"]');if(deductionButton){deductionButton.disabled=!selectedAthlete||scoreDeductions>=10000;deductionButton.textContent=scoreDeductions>=10000?'Limit reached':'−5';}if(undoDeductionButton)undoDeductionButton.disabled=!selectedAthlete||scoreDeductions<=0;
    const totalOutput=$('grit-total');if(totalOutput)totalOutput.textContent=selectedAthlete?`${total} / 50${total>=50?' · target reached':''}${total>50?` · +${total-50} extra credit`:''}`:'Select an athlete';
    const attendance=$('score-attendance');if(attendance)attendance.textContent=selectedAthlete?'+20 points · earned':' +20 points when selected';
    const totalMeter=$('session-score-meter');if(totalMeter){totalMeter.max=50;totalMeter.value=Math.min(50,total);}
    const moment=$('session-score-moment');if(moment)moment.textContent=scoreMoment||'Any outcome. Reset quickly. Keep going.';
    displayIdentity={...displayIdentity,score_effort:scores.effort,score_attitude:scores.attitude,score_resilience:scores.resilience,score_deductions:scoreDeductions,score_bonus:scoreBonus,score_max:scoreScale.max,score_message:scoreMoment};
    paintClock({...timer,...displayIdentity});
    channel?.postMessage({...timer,...displayIdentity});
    if(pairing&&persist){
      const token=pairing,scoresNow={score_effort:scores.effort,score_attitude:scores.attitude,score_resilience:scores.resilience,score_deductions:scoreDeductions,score_bonus:scoreBonus,score_max:scoreScale.max,score_message:scoreMoment};
      writes=writes.catch(()=>{}).then(async()=>{if(pairing===token)await get(db.from('grit_display').update(scoresNow).eq('token',token).select('token').single());})
        .catch(error=>{if($('pair-status'))$('pair-status').textContent='Display score sync failed. '+explain(error);});
    }
  };
  const refreshPairedScore=async()=>{
    const token=pairing,athleteId=$('score-athlete')?.value;
    if(!token||!athleteId||route()!=='session')return;
    try{
      const row=await get(db.from('grit_display').select('athlete_name,score_effort,score_attitude,score_resilience,score_deductions,score_bonus,score_max,score_message').eq('token',token).single());
      const athlete=coached().find(item=>item.id===athleteId);
      if(token!==pairing||athleteId!==$('score-athlete')?.value||row.athlete_name!==athlete?.display_name)return;
      const nextScores={effort:Math.max(0,Number(row.score_effort)||0),attitude:Math.max(0,Number(row.score_attitude)||0),resilience:Math.max(0,Number(row.score_resilience)||0)};
      const nextDeductions=Math.max(0,Number(row.score_deductions)||0),nextBonus=Math.max(0,Number(row.score_bonus)||0),nextMoment=String(row.score_message||'');
      if(nextScores.effort===scores.effort&&nextScores.attitude===scores.attitude&&nextScores.resilience===scores.resilience&&nextDeductions===scoreDeductions&&nextBonus===scoreBonus&&nextMoment===scoreMoment)return;
      scores=nextScores;scoreDeductions=nextDeductions;scoreBonus=nextBonus;scoreMoment=nextMoment;displayIdentity={...displayIdentity,...row};paintScores(false);
    }catch{}
  };
  sessionScoreSyncInterval=window.setInterval(()=>void refreshPairedScore(),1800);
  const resetSessionScore=()=>{
    recordId='';scores=startingScores();scoreDeductions=0;scoreBonus=0;scoreMoment='';
    const profile=coached().find(item=>item.id===$('score-athlete').value);
    if($('score-focus-movement'))$('score-focus-movement').value=profile?.grit_monthly_focus_movement||profile?.development_focus||'';
    if($('score-focus-progress'))$('score-focus-progress').value='';
    if($('score-save-status'))$('score-save-status').textContent='';
    paintScores();
  };
  listen('score-form','grit-new-session',resetSessionScore);
  paintScores();
  const changeSessionAthlete=()=>{
    const id=$('score-athlete').value;
    if(scoreAthlete!==id){scoreAthlete=id;resetSessionScore();}
    if(id){void showAthlete(id,'session');void loadGritLeaderboard(id,$('grit-leaderboard-session'));}
  };
  listen('score-athlete','change',changeSessionAthlete);
  if($('score-athlete').value)changeSessionAthlete();
  listen('score-form','click',event=>{
    const adjustment=event.target.closest('[data-adjust-score]');
    const deduct=event.target.closest('[data-deduct]');
    const bonus=event.target.closest('[data-bonus]');
    if(!$('score-athlete').value)return;
    if(deduct){const delta=Number(deduct.dataset.deduct)||0;scoreDeductions=Math.max(0,Math.min(10000,scoreDeductions+delta));scoreMoment=delta>0?'−5 · accountability for the choice in this moment.':'+5 restored · keep the next step clear.';paintScores();return;}
    if(bonus){const delta=Number(bonus.dataset.bonus)||0;scoreBonus=Math.max(0,Math.min(1000,scoreBonus+delta));scoreMoment=`${delta>0?'+1':'−1'} · encouragement and positive response count.`;paintScores();return;}
    const award=adjustment?.dataset.adjustScore,delta=Number(adjustment?.dataset.delta||0);
    if(!Object.hasOwn(componentLimits,award)||!delta)return;
    const next=Math.max(0,Math.min(componentLimits[award],scores[award]+delta));if(next===scores[award])return;
    scores[award]=next;
    scoreMoment=award==='resilience'?`${delta>0?'+1':'−1'} · got up quickly and kept going.`:award==='attitude'?`${delta>0?'+1':'−1'} · best effort recognized.`:`${delta>0?'+1':'−1'} · curiosity, focus and completed work.`;
    paintScores();
  });
  formAction('score-form',async(data)=>{
    const athleteId=$('score-athlete').value;
    if(!athleteId)throw new Error('Choose an athlete before saving a score.');
    recordId=recordId||crypto.randomUUID();
    const progress=$('score-focus-progress')?.value;
    await get(db.rpc('grit_save_score_v2',{
      p_record_id:recordId,p_athlete_id:athleteId,p_effort:scores.effort,p_attitude:scores.attitude,p_resilience:scores.resilience,
      p_deductions:scoreDeductions,p_extra_points:scoreBonus,p_focus_movement:String($('score-focus-movement')?.value||'').trim()||null,
      p_focus_progress:progress===''||progress==null?null:Number(progress),p_private_note:String(data.notes||'').trim(),
    }));
    if($('score-save-status'))$('score-save-status').textContent='Grit score saved. The seven-day leaderboard is updated.';
    void loadGritLeaderboard(athleteId,$('grit-leaderboard-session'));
    void showAthlete(athleteId,'session');
    announce('Grit score saved.');
  },message=>{if($('score-save-status'))$('score-save-status').textContent=message;});
  listen('dictate','click', event => dictateInto($('notes'), event.currentTarget));
}
function dictateInto(field, button, onTranscript, replace = false) {
  if (recognition) { recognition.stop(); return; }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const request = Speech ? new Speech() : null;
  if (!request || !('processLocally' in request)) {
    field.focus();
    announce('Use the microphone on your iPad keyboard to dictate into the field, or type your text.');
    return;
  }
  const label = button.textContent;
  request.processLocally = true;
  request.lang = 'en-US';
  request.onresult = event => {
    if (!field.isConnected) return;
    const transcript = event.results[0][0].transcript;
    field.value = ((replace ? '' : field.value) + ' ' + transcript).trim().slice(0, field.maxLength);
    field.dispatchEvent(new Event('input',{ bubbles:true }));
    onTranscript?.(transcript);
  };
  request.onerror = () => {
    if (field.isConnected) {
      field.focus();
      announce('Browser dictation could not start. Try your keyboard microphone or type into the field.');
    }
  };
  request.onend = () => {
    if (recognition === request) recognition = null;
    button.textContent = label;
  };
  try { request.start(); recognition = request; button.textContent = 'Stop dictation'; }
  catch (error) { announce(explain(error)); }
}
function bindLibrary(readOnlyPreview=false) {
  const filter = () => {
    const query = $('search').value.trim().toLowerCase();
    const category = $('category').value;
    const home = $('equipment').value === 'home';
    const vault = $('coach-category').value;
    const list = exercises.filter(item => (!home || item.home) &&
      (!category || item.category === category) && (!vault || (vault === 'all' ? item.source === 'Coach vault' : item.vaultCategory === vault)) &&
      item.name.toLowerCase().includes(query));
    $('exercise-count').textContent = list.length + ' of ' + exercises.length + ' movements';
    $('exercise-list').innerHTML = list.map(item => `<details class="exercise-detail"><summary><span>${escape(item.name)}</span><small>Open</small></summary>
      <div class="exercise-detail-content"><div>
      <p>${escape(item.equipment)} · ${escape(item.vaultCategory || item.sport)} · ${escape(item.level)}</p>
      ${exercisePhotosMarkup(item)}<h3>How to do it</h3><ol class="exercise-steps">${stepsForExercise(item).map(step=>`<li>${escape(step)}</li>`).join('')}</ol>
      <p>${escape(item.cue)}</p>${item.muscles ? `<p>Muscles · ${escape(item.muscles)}</p>` : ''}
      ${item.error ? `<p>Watch for ${escape(item.error.toLowerCase())}.</p>` : ''}
      ${item.progression ? `<p>${escape(item.progression)}</p>` : ''}
      ${item.anatomy && !item.reviewRequired ? `<a href="${readOnlyPreview?'#athlete-preview/anatomy':'#anatomy'}/${escape(item.anatomy)}">View related anatomy</a>` : ''}
      ${item.reviewRequired ? '<p class="field-help">This GRIT-specific version needs a coach demonstration before trying it.</p>' : ''}</div></div></details>`).join('');
  };
  const routeParts=location.hash.slice(1).split('/');
  const named = readOnlyPreview ? routeParts[2]||'' : routeParts[1]||'';
  if(named==='sessions') $('vault-speed-sessions')?.setAttribute('open','');
  if (named && named!=='sessions') {
    try { $('search').value = decodeURIComponent(named); }
    catch { $('search').value = ''; }
  }
  listen('search','input',filter);
  listen('category','change',filter);
  listen('equipment','change',filter);
  listen('coach-category','change',filter);
  filter();
  if (named) $('exercise-list').querySelector('details')?.setAttribute('open','');
}
function bindAnatomy(readOnlyPreview=false) {
  const movement = $('anatomy-movement');
  const list = () => sportAnatomy[$('anatomy-sport').value].movements;
  let selectedMuscle = '';
  const showStep = (step, focus = false) => {
    $('view').querySelectorAll('[data-anatomy-pane]').forEach(el => { el.hidden = Number(el.dataset.anatomyPane) !== step; });
    $('view').querySelectorAll('[data-anatomy-step]').forEach(el => { if (Number(el.dataset.anatomyStep) === step) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    if (focus) $('view').querySelector('.movement-panel')?.scrollIntoView({block:'start',behavior:'smooth'});
  };
  const stanceKey = () => $('anatomy-sport').value;
  const getStance = () => sportMovementFigures[stanceKey()]?.[movement.value] || null;
  const mapPoints = () => {
    const points=Object.fromEntries(list()[movement.value].roles.map(([id]) => [id,getStance()?.regions?.[id]]).filter(([,point]) => point));
    if(!getStance()?.portraitCrop)return points;
    const visibleWidth=getStance().aspectRatio/getStance().sourceAspectRatio*100;
    const cropStart=(100-visibleWidth)/2;
    return Object.fromEntries(Object.entries(points).map(([id,[x,y]])=>{
      const croppedX=(x-cropStart)/visibleWidth*100;
      return [id,[croppedX,y,croppedX<50?14:86,y]];
    }));
  };
  const schematicLocations = {
    delts:[74,27], chest:[85,29], arms:[78,38], core:[85,39], forearms:[79,47],
    lats:[39,40], quads:[85,58], glutes:[35,50], hamstrings:[34,65],
    gastrocnemius:[29,78], soleus:[75,83], back:[33,32], rearDelts:[43,29],
    lowback:[34,44], calves:[38,78],
  };
  const paintSchematic = () => {
    const ids = [...new Set([...list()[movement.value].roles.map(([id])=>id),selectedMuscle])].filter(id=>muscles[id] && schematicLocations[id]);
    $('schematic-points').innerHTML = ids.map(id=>{
      const [x,y]=schematicLocations[id];
      return `<button type="button" class="schematic-point" data-muscle="${id}" aria-label="Explore ${escape(muscles[id][0])}" aria-pressed="${selectedMuscle===id}" title="${escape(muscles[id][0])}" style="--point-x:${x}%;--point-y:${y}%"><span aria-hidden="true"></span></button>`;
    }).join('');
  };
  const paintMap = () => {
    const targets = mapPoints();
    const pose = Boolean(getStance());
    const map = $('athlete-map');
    map.classList.toggle('stance-map',pose);
    const landscapeAction=Boolean(pose && getStance()?.aspectRatio>1);
    const portraitAction=Boolean(pose && getStance()?.portraitCrop);
    map.classList.toggle('landscape-map',landscapeAction);
    map.classList.toggle('portrait-map',portraitAction);
    map.parentElement?.classList.toggle('landscape-action',landscapeAction);
    map.parentElement?.classList.toggle('portrait-action',portraitAction);
    const sport = $('anatomy-sport').value;
    const movementTitle=list()[movement.value].title;
    const art = './images/' + (getStance()?.image || (sport==='softball'?'anatomy-softball-pitching.jpg':'anatomy-baseball-pitching.webp'));
    const athleteDescription = sport==='baseball' ? 'Youth male baseball athlete' : sport==='softball' ? 'Youth female softball athlete' : 'Athlete';
    const alt = athleteDescription + ' in a ' + movementTitle.toLowerCase() + ' action pose, with approximate muscle learning markers over clothing';
    const src = /\.(?:webp|jpe?g|png)$/i.test(art) ? art : `${art}.webp`;
    const imageWidth = pose && getStance()?.portraitCrop ? 720 : pose && getStance()?.aspectRatio ? 1280 : 720;
    const imageHeight = pose && getStance()?.portraitCrop ? 960 : pose && getStance()?.aspectRatio ? 720 : 1080;
    const aspect = getStance()?.aspectRatio || 2/3;
    map.innerHTML = `<img src="${src}" width="${imageWidth}" height="${imageHeight}" alt="${alt}">
      ${Object.entries(targets).map(([id,[x,y,lx,ly]]) => {
        const labels = pose && !portraitAction && Number.isFinite(lx);
        const dx = lx-x, dy = (ly-y)/aspect;
        const lineLength = Math.hypot(dx,dy);
        const angle = Math.atan2(dy,dx)*180/Math.PI;
        return `${labels ? `<span class="muscle-leader" aria-hidden="true" style="--point-x:${x}%;--point-y:${y}%;--lead-width:${lineLength}%;--lead-angle:${angle}deg"></span>
          <span class="muscle-label" data-muscle="${id}" aria-hidden="true" style="--point-x:${lx}%;--point-y:${ly}%">${escape(muscleLabels[id])}</span>` : ''}
          <button type="button" class="muscle-point" aria-label="Explore ${escape(muscles[id][0])} on athlete"
            title="${escape(muscles[id][0])}" aria-pressed="${selectedMuscle === id}" data-muscle="${id}"
            style="--point-x:${x}%;--point-y:${y}%"><span aria-hidden="true">+</span></button>`;
      }).join('')}`;
    paintSchematic();
  };
  const pick = (id, moveFocus = false) => {
    const data = muscles[id];
    if (!data) return;
    selectedMuscle = id;
    paintSchematic();
    for (const target of $('view').querySelectorAll('[data-muscle][aria-pressed]')) {
      target.setAttribute('aria-pressed', String(target.dataset.muscle === id));
    }
    $('schematic-selected').textContent=data[0];
    const item = list()[movement.value];
    const role = item.roles.find(([key]) => key === id)?.[1];
    const example = exercises.find(ex => ex.name === data[2]);
    const recommendations = {
      delts:['Dumbbell overhead press','Prone Y raise','Face pull'], chest:['Push-up','Incline push-up','Dumbbell bench press'],
      core:['Dead bug','Forearm plank','Side plank'], arms:['Close-grip push-up','Farmer carry','Grip and Hit Curls 3 ways!'],
      quads:['Supported split squat','Reverse lunge','Low step-up'], calves:['Single-leg calf raise','Calf Raises 3 Ways!','Calf Raise in Lunge'],
      back:['Chest-supported dumbbell row','One-arm dumbbell row','Face pull'], lats:['Lat pulldown','One-arm dumbbell row','Chin-up'],
      glutes:['Single-leg glute bridge','Single-leg Romanian deadlift','Lateral lunge'],
      hamstrings:['Single-leg Romanian deadlift','Kickstand Romanian deadlift','Single-leg slider curl'],
      adductors:['Lateral lunge','Goblet lateral lunge','Lateral shuffle'], hipflexors:['Wall march','A-march','Reverse Lunge to Knee Up'],
      cuff:['Prone W raise','Prone Y raise','Face pull'], forearms:['Farmer carry','Suitcase carry','Grip and Hit Curls 3 ways!'],
      rearDelts:['Face pull','Band pull-apart','Prone T raise'], lowback:['Bird dog','Dead bug','Suitcase carry'],
      gastrocnemius:['Single-leg calf raise','Calf Raises 3 Ways!','Calf Raise in Lunge'],
      soleus:['Single-leg calf raise','Calf Raise in Lunge','Calf Raises 3 Ways!'],
      serratus:['Scapular push-up','Push-up','Prone Y raise'],
    }[id] || [data[2]];
    const related = recommendations.map(name=>exercises.find(ex=>!ex.reviewRequired && ex.name.toLowerCase()===name.toLowerCase())).filter(Boolean);
    if (example && !related.some(ex=>ex.name===example.name) && related.length<3) related.unshift(example);
    const [build, compensate] = muscleLoad[id] || ['Build strength gradually with your coach.', 'Movement changes can have several causes.'];
    const [capacity, prevention] = muscleCapacity[id] || ['This area may fatigue during repeated work.', 'Build workload gradually and allow recovery.'];
    $('muscle-info').innerHTML = `<div class="eyebrow">MUSCLE GROUP</div><h2>${escape(data[0])}</h2>
      <h3>What it does</h3><p>${escape(data[1])}</p>
      <section class="muscle-key muscle-engage"><h3>How to feel and engage it</h3><p>${escape(muscleEngagement[id])}</p></section>
      <section class="muscle-key"><h3>Role in ${escape(item.title.toLowerCase())}</h3><p>${escape(role || data[1])}</p></section>
      <section class="muscle-key"><h3>If capacity is low</h3><p>${escape(capacity)}</p></section>
      <section class="muscle-key"><h3>Possible compensation patterns</h3><p>${escape(compensate)}</p>
      <p class="field-help">These are possible signs. Movement alone cannot identify which muscle is weak.</p></section>
      <section class="muscle-key muscle-pitch"><h3>How capacity may affect ${escape(item.title.toLowerCase())}</h3><p>Lower capacity may contribute to fatigue or reduced control in this role. Pitch speed and accuracy depend on the whole sequence, timing and workload; this guide cannot predict a result from one muscle alone.</p></section>
      <h3>Train it · 3 options</h3><p>${escape(build)}</p>
      ${related.length ? '<ol class="list muscle-drills">' + related.slice(0,3).map(ex =>
        `<li><a href="${readOnlyPreview?'#athlete-preview/library':'#library'}/${encodeURIComponent(ex.name)}">${escape(ex.name)} →</a></li>`).join('') + '</ol>' : `<ol class="list muscle-drills"><li>${escape(data[2])}</li></ol>`}
      <section class="muscle-risk"><h3>Injury prevention</h3><p>${escape(prevention)}</p></section>`;
    if (moveFocus) showStep(2, true);
  };
  const showMovement = preferred => {
    const item = list()[movement.value];
    paintMap();
    $('movement-detail').innerHTML = `<section class="movement-risk" aria-label="Movement injury prevention">
      <div class="eyebrow">${escape(item.title)}</div><h3>Injury prevention</h3><p>${escape(item.load)}</p>
      <h4>When fatigue shifts the load</h4><p>${escape(item.compensation)}</p>
      <p class="field-help">These patterns have several possible causes. Pain that persists or changes how an athlete moves is a reason to pause and seek a qualified assessment.</p>
      <details class="anatomy-sources"><summary>Evidence and safety references</summary><ul class="list">${(sportAnatomy[$('anatomy-sport').value].sources||[]).map(source=>`<li><a href="${source.url}" target="_blank" rel="noreferrer">${escape(source.label)} ↗</a></li>`).join('')}</ul><p class="field-help">These sources inform general movement education. They do not diagnose an injury or establish that one muscle is the cause of a movement pattern.</p></details>
    </section>
    <div class="movement-muscles" aria-label="Muscles involved in this movement">
      ${item.roles.map(([id]) => `<button class="secondary" type="button" data-muscle="${id}" aria-pressed="false">${escape(muscles[id][0])}</button>`).join('')}
    </div>`;
    pick(Object.hasOwn(muscles,preferred) ? preferred : item.roles[0][0]);
  };
  const showSport = (preferredMovement='',preferredMuscle='') => {
    movement.innerHTML = Object.entries(list()).map(([id, item]) => `<option value="${id}">${escape(item.title)}</option>`).join('');
    movement.value=Object.hasOwn(list(),preferredMovement)?preferredMovement:Object.keys(list())[0];
    showMovement(preferredMuscle);
  };
  const routeParts=location.hash.slice(1).split('/');
  const offset=readOnlyPreview?2:1;
  const first=routeParts[offset]||'';
  if(Object.hasOwn(sportAnatomy,first)) {
    $('anatomy-sport').value=first;
    showSport(routeParts[offset+1]||'',routeParts[offset+2]||'');
    if(routeParts[offset+2]&&Object.hasOwn(muscles,routeParts[offset+2])) requestAnimationFrame(()=> showStep(2,true));
  } else {
    const legacyMuscle=Object.hasOwn(muscles,first)?first:'';
    const legacyMovement=Object.hasOwn(sportAnatomy[$('anatomy-sport').value].movements,first)?first:'';
    const targetMuscle=legacyMuscle||routeParts[offset+1]||'';
    showSport(legacyMovement,targetMuscle);
    if(targetMuscle&&Object.hasOwn(muscles,targetMuscle)) requestAnimationFrame(()=> showStep(2,true));
  }
  showStep(0);
  $('view').querySelectorAll('[data-anatomy-step],[data-anatomy-go]').forEach(button => button.addEventListener('click', () => showStep(Number(button.dataset.anatomyStep ?? button.dataset.anatomyGo), true)));
  for (const container of ['athlete-map','schematic-points','muscle-buttons','movement-detail']) {
    listen(container,'click', event => {
      const hit = event.target.closest('[data-muscle]');
      if (hit) pick(hit.dataset.muscle,true);
    });
  }
  listen('anatomy-sport','change', () => showSport());
  listen('anatomy-movement','change', () => showMovement());
}
function bindLab() {
  const video = $('video');
  const canvas = $('plate-overlay'), stage = $('video-stage'), status = $('hip-thrust-status');
  let mode = '';
  let dragStart = null;
  let dragCurrent = null;
  let plate = null;
  let bottom = null;
  let lockout = null;
  let result = null;
  const save = $('save-metric');

  const pointerPoint = event => {
    const rect = canvas.getBoundingClientRect();
    return { x:(event.clientX-rect.left)*video.videoWidth/rect.width,
      y:(event.clientY-rect.top)*video.videoHeight/rect.height };
  };
  const paint = () => {
    if (!canvas.width || !canvas.height) return;
    const context = canvas.getContext('2d');
    context.clearRect(0,0,canvas.width,canvas.height);
    if (plate) {
      context.strokeStyle='#54e7a0'; context.lineWidth=Math.max(3,canvas.width/300);
      context.beginPath(); context.ellipse(plate.x,plate.y,plate.rx,plate.ry,0,0,Math.PI*2); context.stroke();
    }
    for (const [mark,color,label] of [[bottom,'#ffb15e','B'],[lockout,'#66c9ff','L']]) if (mark) {
      context.fillStyle=color; context.strokeStyle='#111'; context.lineWidth=Math.max(2,canvas.width/500);
      context.beginPath(); context.arc(mark.x,mark.y,Math.max(8,canvas.width/90),0,Math.PI*2); context.fill(); context.stroke();
      context.fillStyle='#111'; context.font=`bold ${Math.max(12,canvas.width/55)}px sans-serif`; context.textAlign='center'; context.textBaseline='middle'; context.fillText(label,mark.x,mark.y);
    }
    if (mode==='plate' && dragStart && dragCurrent) {
      context.strokeStyle='#54e7a0'; context.lineWidth=Math.max(3,canvas.width/300);
      context.beginPath(); context.ellipse((dragStart.x+dragCurrent.x)/2,(dragStart.y+dragCurrent.y)/2,
        Math.abs(dragCurrent.x-dragStart.x)/2,Math.abs(dragCurrent.y-dragStart.y)/2,0,0,Math.PI*2); context.stroke();
    }
  };
  const activate = (nextMode,instruction) => {
    if (video.readyState < 1 || video.paused === false) video.pause();
    mode=nextMode; dragStart=null; dragCurrent=null;
    canvas.classList.toggle('is-annotating',Boolean(mode));
    status.textContent=instruction;
  };
  const updateControls = () => {
    const loaded=video.readyState>=1;
    $('mark-plate').disabled=!loaded;
    $('mark-bottom').disabled=!loaded||!plate;
    $('mark-lockout').disabled=!loaded||!plate||!bottom;
    $('calculate-hip-thrust').disabled=!loaded||!plate||!bottom||!lockout;
    $('clear-hip-thrust').disabled=!plate&&!bottom&&!lockout;
    if(save) save.disabled=!result;
    paint();
  };
  listen('clip','change',()=>{
    if(videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl=''; plate=null; bottom=null; lockout=null; result=null; mode='';
    $('hip-thrust-result').textContent='';
    video.removeAttribute('src'); video.load(); stage.hidden=true; canvas.width=0; canvas.height=0;
    const file=$('clip').files?.[0];
    if(!file) { stage.hidden=true; updateControls(); return; }
    if(file.type && !file.type.startsWith('video/')) { status.textContent='Choose a video file.'; return; }
    videoUrl=URL.createObjectURL(file); video.src=videoUrl; stage.hidden=false;
    status.textContent='Video loaded when playback controls appear. Pause at a clear side-view frame to mark the plate.';
    video.load(); updateControls();
  });
  listen('video','loadedmetadata',()=>{
    canvas.width=video.videoWidth; canvas.height=video.videoHeight;
    video.pause(); status.textContent='Pause on a clear frame, then draw around the outside of the visible 45 cm plate.'; updateControls();
  });
  listen('video','error',()=>{ status.textContent='This browser could not read that video. Try the original iPhone slow-motion file or export a compatible MP4.'; });
  listen('mark-plate','click',()=>activate('plate','Drag a close ellipse around the outside edge of one 45 cm plate.'));
  listen('mark-bottom','click',()=>activate('bottom','Pause at the bottom of one rep, then tap the center of the same plate.'));
  listen('mark-lockout','click',()=>activate('lockout','Pause at lockout for that rep, then tap the center of the same plate.'));
  listen('clear-hip-thrust','click',()=>{
    plate=null; bottom=null; lockout=null; result=null; $('hip-thrust-result').textContent='';
    if(save) save.disabled=true; activate('','Marks cleared. Start again at the calibration frame.'); updateControls();
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!mode||video.readyState<1)return;
    event.preventDefault(); canvas.setPointerCapture(event.pointerId);
    const point=pointerPoint(event);
    if(mode==='plate') {dragStart=point;dragCurrent=point;paint();return;}
    const mark={...point,time:video.currentTime};
    if(mode==='bottom') {bottom=mark;lockout=null;status.textContent='Bottom marked. Move to the lockout frame, pause, and mark the center of that plate.';}
    if(mode==='lockout') {lockout=mark;status.textContent='Both rep positions marked. Calculate the one-rep mean speed.';}
    mode='';canvas.classList.remove('is-annotating');updateControls();
  });
  canvas.addEventListener('pointermove',event=>{if(mode==='plate'&&dragStart){dragCurrent=pointerPoint(event);paint();}});
  canvas.addEventListener('pointerup',event=>{
    if(mode!=='plate'||!dragStart)return;
    dragCurrent=pointerPoint(event);
    const rx=Math.abs(dragCurrent.x-dragStart.x)/2, ry=Math.abs(dragCurrent.y-dragStart.y)/2;
    if(rx<4||ry<4){status.textContent='The ellipse was too small. Draw around the whole circular plate face.';dragStart=null;dragCurrent=null;paint();return;}
    plate={x:(dragStart.x+dragCurrent.x)/2,y:(dragStart.y+dragCurrent.y)/2,rx,ry,diameterPixels:(rx+ry)};
    bottom=null;lockout=null;result=null;mode='';canvas.classList.remove('is-annotating');
    status.textContent=`Plate calibrated at ${plate.diameterPixels.toFixed(0)} video pixels across. Mark the bottom and lockout frames for one rep.`;
    updateControls();
  });
  listen('calculate-hip-thrust','click',()=>{
    try {
      result=oneRepBarSpeed({plateDiameterPixels:plate?.diameterPixels,plateDiameterCm:Number($('plate-diameter').value),
        bottomY:bottom?.y,topY:lockout?.y,bottomTime:bottom?.time,topTime:lockout?.time,
        timeMultiplier:Number($('time-multiplier').value)});
      $('hip-thrust-result').textContent=`Estimated travel ${result.travelCm.toFixed(1)} cm · elapsed ${result.elapsedSeconds.toFixed(3)} s · mean bar speed ${result.averageSpeedMps.toFixed(2)} m/s.`;
      if(save) save.disabled=false;
      status.textContent='One-rep estimate ready. Review your calibration and marked endpoints before saving.';
    } catch(error) { result=null; if(save) save.disabled=true; $('hip-thrust-result').textContent=error.message; }
  });
  listen('time-multiplier','change',()=>{result=null;$('hip-thrust-result').textContent='';if(save)save.disabled=true;updateControls();});
  listen('plate-diameter','input',()=>{result=null;$('hip-thrust-result').textContent='';if(save)save.disabled=true;updateControls();});
  formAction('metric-form',async(data,form)=>{
    if(!isCoach()||!result) throw new Error('Complete and review the one-rep estimate first.');
    if(!coached().some(athlete=>athlete.id===data.athlete)) throw new Error('Choose an athlete on your roster.');
    await get(db.from('grit_metrics').insert({athlete_id:data.athlete,test:data.test.trim(),
      value:result.averageSpeedMps,unit:'m/s',method:`One-rep video estimate; ${$('plate-diameter').value} cm plate reference; ${result.travelCm.toFixed(1)} cm travel over ${result.elapsedSeconds.toFixed(3)} s.`}));
    if(form.isConnected) {form.reset();result=null;$('hip-thrust-result').textContent='Measurement saved to the athlete profile.';updateControls();}
  },message=>{const target=$('metric-status');if(target)target.textContent=message;});
  updateControls();
}
function bindPortal() {
  bindFamilyHomeScreenPrompt();
  if (isFamily()) bindFamilyNotifications();
  bindShare();
  bindCoachPayments();
  bindTrainingRequests();
  if (profiles.length === 1) $('portal-athlete').value = profiles[0].id;
  void bindFamilyPin();
  const show = () => {
    selected = $('portal-athlete')?.value || '';
    const profile=profiles.find(profile=>profile.id===selected);
    void applyAthleteLoginBackdrop(profile);
    showAthlete(selected, 'portal');
    void loadPortalRecords(selected);
    void loadAthleteHomework(selected,'portal-homework-content','portal-homework-status');
  };
  listen('portal-athlete','change', show);
  show();
}
function bindDisplay() {
  const token = location.hash.split('/')[1] || '';
  displayRead = { token, lastRequest:0, state:null, busy:false };
  paintDisplayWallClock();
  $('display-status').textContent = token ? 'Connecting to the live GRIT session…' : 'Open this display in another tab on the coach device, or pair this screen from Session Floor.';
  if (token) void pollDisplay();
  else channel?.postMessage({ request:'timer' });
  document.querySelector('.tv-scores')?.addEventListener('click',event=>{
    const button=event.target.closest('[data-tv-score-field]');
    if(!button)return;
    void adjustPairedDisplayScore(button.dataset.tvScoreField,Number(button.dataset.tvScoreDelta),button);
  });
  listen('display-run-sound','click',event=>{
    displayRunSoundEnabled=!displayRunSoundEnabled;
    event.currentTarget.setAttribute('aria-pressed',String(displayRunSoundEnabled));
    event.currentTarget.textContent=displayRunSoundEnabled?'GRIT Run sound on':'Enable GRIT Run sound';
    if(displayRunSoundEnabled)playGritRunCue();
  });
  listen('fullscreen','click', () => {
    if (!document.documentElement.requestFullscreen) { $('display-status').textContent = 'Use your browser’s full screen option.'; return; }
    document.documentElement.requestFullscreen().catch(() => { $('display-status').textContent = 'Full screen is unavailable.'; });
  });
}
function paintDisplayWallClock() {
  const timeNode=$('display-wall-time'),dateNode=$('display-wall-date');
  if(!timeNode||!dateNode)return;
  const now=new Date();
  timeNode.textContent=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(now);
  timeNode.dateTime=now.toISOString();
  dateNode.textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(now);
}
async function pollDisplay() {
  const check = displayRead;
  if (!/^[0-9a-f-]{36}$/i.test(check.token)) {
    $('display-status').textContent = 'This pairing link is invalid.';
    return;
  }
  if (check.busy || Date.now() - check.lastRequest < 1500) return;
  check.lastRequest = Date.now();
  check.busy = true;
  try {
    const response = await fetch(url + '/rest/v1/grit_display?select=phase,feedback,ends_at,seconds,athlete_name,athlete_context,athlete_photo_url,session_title,next_session,workout_display,score_effort,score_attitude,score_resilience,score_deductions,score_bonus,score_max,score_message,session_prompt_state,session_prompts,homework_display,grit_run_name,grit_run_duration,grit_run_status,grit_run_started_at,grit_run_elapsed_ms', {
      headers:{ apikey:key, 'x-client-info':'grit-display/' + check.token }, cache:'no-store',
    });
    if (!response.ok) throw new Error('Could not connect to the coach session.');
    const [state] = await response.json();
    if (check !== displayRead || route() !== 'display') return;
    check.state = state;
    $('display-status').textContent = state ? 'Linked to the live GRIT session' : 'Pairing expired or ended.';
    if($('display-score-control-status'))$('display-score-control-status').textContent=state?'Coach controls · live score updates are enabled.':'Pair this display from Session Floor before adjusting scores.';
    if (state) paintClock(state);
    else { if($('display-score-total'))$('display-score-total').textContent='—'; if($('display-score-meter'))$('display-score-meter').value=0; if($('display-feedback'))$('display-feedback').textContent=''; }
  } catch (error) {
    if (check === displayRead && route() === 'display') $('display-status').textContent = explain(error) + ' Retrying…';
  } finally { check.busy = false; }
}
channel?.addEventListener('message', ({ data }) => {
  if (route() !== 'display' && data?.request === 'timer') channel.postMessage({ ...timer, ...displayIdentity });
  else if (route() === 'display' && data && Object.hasOwn(data,'phase')) paintClock(data);
});
// Page controls keep long existing screens reachable without gesture navigation.
// Turf deliberately retains the browser's normal continuous scrolling.
let screenNavigationFrame = 0;
function screenStep() { return Math.max(120, Math.floor(window.innerHeight * .68)); }
function refreshScreenNavigation() {
  cancelAnimationFrame(screenNavigationFrame);
  screenNavigationFrame=requestAnimationFrame(()=>{
    const nav=$('screen-navigation');
    if (!nav || !document.documentElement.classList.contains('screen-mode')) return;
    if(document.body.classList.contains('assessment-mode')){nav.hidden=true;return;}
    const max=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
    nav.hidden=max<=2;
    $('screen-previous').disabled=window.scrollY<=2;
    $('screen-next').disabled=window.scrollY>=max-2;
    const total=Math.max(1,Math.ceil(max/screenStep())+1);
    const current=window.scrollY>=max-2?total:Math.min(total,Math.floor(window.scrollY/screenStep())+1);
    $('screen-position').textContent=`${current} / ${total}`;
  });
}
function setScreenMode(page) {
  const paged=(page!=='turf'||location.hash.split('/')[1]==='assessment') && page!=='display';
  document.documentElement.classList.toggle('screen-mode',paged);
  if(!paged) $('screen-navigation').hidden=true;
  else refreshScreenNavigation();
}
$('screen-previous').addEventListener('click',()=>window.scrollBy({top:-screenStep(),behavior:'auto'}));
$('screen-next').addEventListener('click',()=>window.scrollBy({top:screenStep(),behavior:'auto'}));
window.addEventListener('scroll',refreshScreenNavigation,{passive:true});
window.addEventListener('resize',refreshScreenNavigation,{passive:true});
new MutationObserver(refreshScreenNavigation).observe($('view'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
const views = { home, assessment:guestAssessmentPage, turf:turfPage, about:aboutPage, dashboard, roster, program, session, library, anatomy:anatomyView, potential:potentialView, challenges:challengesView, lab, portal, profile:athleteProfile, display, 'athlete-preview':athletePreview };
const bindings = { home:bindHome, assessment:bindGuestAssessment, turf:bindTurf, about:bindAboutPage, dashboard:bindDashboard, roster:bindRoster, program:bindProgram, session:bindSession, library:bindLibrary,
  anatomy:bindAnatomy, challenges:bindChallenges, lab:bindLab, portal:bindPortal, profile:bindAthleteProfile, display:bindDisplay, 'athlete-preview':bindAthletePreview };
function render() {
  disposeTurfAssessment?.();disposeTurfAssessment=null;
  if(isAthlete()&&location.hash==='#portal')history.replaceState(null,'','#profile');
  if(location.hash==='#athlete-preview/progress')history.replaceState(null,'','#athlete-preview/profile');
  const page = route();
  if (page!=='portal' || isCoach()) clearAthleteLoginBackdrop();
  document.body.classList.toggle('tv', page === 'display');
  document.body.classList.toggle('landing', page === 'home' || (page === 'dashboard' && !isCoach()));
  document.body.dataset.page = page;
  document.body.classList.toggle('assessment-mode',page==='assessment'||(page==='turf' && location.hash.split('/')[1]==='assessment'));
  setScreenMode(page);
  $('route-label').textContent = names[page].toUpperCase();
  $('account').textContent = user ? 'Sign out' : page==='home' ? 'Coach sign-in' : 'Sign in';
  $('account').hidden = page === 'athlete-preview' && !user;
  $('account').disabled = !authReady;
  const athleteFacing=isAthlete()||page==='athlete-preview';
  const navLinks=$('primary-links');
  const navToggle=document.querySelector('.nav-toggle');
  const linkRows=isCoach()&&!athleteFacing
    ? [['Home','#home'],['Guest Assessment','#assessment'],['Athlete roster','#roster'],['Athlete view','#athlete-preview/home'],['Image workout builder','./athlete-app-preview/builder/'],['Open session floor','#session'],['Challenges & Leaders','#challenges'],['Exercise library','#library'],['Anatomy','#anatomy'],['Pathways','#potential'],['Performance Metrics · Coming Soon','#lab'],['Family portal','#portal'],['About GRIT','#about']]
      : page==='athlete-preview'
      ? [['Home','#athlete-preview/home'],['Profile','#athlete-preview/profile'],['GRIT Training','#athlete-preview/training'],['Challenges & Leaders','#athlete-preview/challenges'],['Anatomy','#athlete-preview/anatomy'],['Pathways','#athlete-preview/potential'],['Exercise vault','#athlete-preview/library'],['About GRIT','#about']]
    : isAthlete()
      ? [['Home','#home'],['Athlete home','#dashboard'],['My profile','#profile'],['GRIT Training','#program'],['Challenges & Leaders','#challenges'],['Exercise library','#library'],['Anatomy','#anatomy'],['Pathways','#potential'],['About GRIT','#about']]
      : user ? [['Home','#home'],['Family home','#dashboard'],['Family portal','#portal'],['Athlete profile','#profile'],['Challenges & Leaders','#challenges'],['Pathways','#potential'],['About GRIT','#about']]
        : [['Home','#home'],['GRIT on Turf','#turf'],['About GRIT','#about'],['Pathways','#potential']];
  if(!linkRows.some(([,href])=>href==='#turf')) linkRows.push(['GRIT on Turf','#turf']);
  navLinks.innerHTML=linkRows.map(([label,href])=>`<a href="${href}">${label}</a>`).join('');
  $('gym-display-link').hidden=!isCoach()||athleteFacing;
  $('quick-mic').hidden=!isCoach()||athleteFacing;
  document.querySelectorAll('nav a').forEach(link => {
    link.onclick = () => {
      document.querySelector('.nav-toggle').setAttribute('aria-expanded','false');
      document.querySelector('.nav-links').classList.remove('is-open');
      if(link.hash===location.hash) window.scrollTo(0,0);
    };
    const previewSection=location.hash.split('/')[1]||'home';
    if (page==='athlete-preview' ? link.hash.split('/')[1]===previewSection : link.hash === '#' + page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  const menuLinks = document.querySelector('.nav-links');
  navToggle.setAttribute('aria-expanded','false');
  navToggle.onclick = () => {
    const open = navToggle.getAttribute('aria-expanded') !== 'true';
    navToggle.setAttribute('aria-expanded',String(open));
    menuLinks.classList.toggle('is-open',open);
  };
  menuLinks.classList.remove('is-open');
  $('view').innerHTML = views[page]();
  bindings[page]?.();
  refreshScreenNavigation();
  const routeAnchor=location.hash.split('/').at(-1);
  if(page==='turf' && routeAnchor==='sessions') requestAnimationFrame(()=>document.getElementById('turf-sessions')?.scrollIntoView({behavior:'smooth',block:'start'}));
  if(routeAnchor==='homework') requestAnimationFrame(()=>document.getElementById(routeAnchor)?.scrollIntoView({behavior:'smooth',block:'start'}));
  if (!user && authReady && coachLinkToken()) void openCoachPin();
}

setInterval(() => {
  if (route() === 'session') { paintClock(timer); paintSessionStopwatch(); }
  if(route()==='challenges')paintGritRun();
  if (route() === 'display' && displayRead.token) {
    if (displayRead.state) paintClock(displayRead.state);
    void pollDisplay();
  }
}, 1000);
channel?.addEventListener('message', ({ data }) => {
  if (route() !== 'display' || displayRead.token || !['rest','work'].includes(data?.phase)) return;
  displayRead.state = data;
  $('display-status').textContent = 'Linked to browser timer';
  paintClock(data);
});
setInterval(() => {
  if (route() === 'display' && !displayRead.token && displayRead.state) paintClock(displayRead.state);
}, 1000);
setInterval(()=>{if(route()==='display')paintDisplayWallClock();},1000);
setInterval(refreshVisibleSessions,120000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') refreshVisibleSessions(); });
window.addEventListener('focus',refreshVisibleSessions);

window.addEventListener('hashchange', () => {
  document.querySelectorAll('.blueprint-today-dialog,.blueprint-welcome,#blueprint-guide-dialog').forEach(dialog=>{if(dialog.open&&typeof dialog.close==='function')dialog.close();if(!dialog.id)dialog.remove();});
  announce();
  if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
  if (profilePhotoPreviewUrl) { URL.revokeObjectURL(profilePhotoPreviewUrl); profilePhotoPreviewUrl = ''; }
  recognition?.abort();
  render();
  window.scrollTo(0,0);
});
const coachDeviceKey = 'grit-coach-device-link';
const coachLinkToken = () => location.hash.match(/^#roster\/coach\/([a-f0-9]{64})$/)?.[1] || '';

async function openCoachPin(tokenOverride = '') {
  const dialog = $('login'), target = $('coach-pin-content');
  const token = tokenOverride || coachLinkToken() || safeStorage('sessionStorage','getItem',coachDeviceKey)
    || safeStorage('localStorage','getItem',coachDeviceKey);
  if (!dialog.open) dialog.showModal();
  if (!token) {
    if (isCoach()) {
      target.innerHTML='<p>You are signed in. Set up a PIN if you want PIN access on this device.</p><button type="button" id="enroll-this-device">Set up a PIN</button><p id="coach-pin-status" role="status"></p>';
      listen('enroll-this-device','click',enrollCoachPin);
    } else showCoachPasswordLogin();
    return;
  }
  const rememberedLink = token === safeStorage('localStorage','getItem',coachDeviceKey);
  const keepSignedInDefault = rememberedLink || rememberDevice();
  target.textContent = 'Checking your coach link…';
  try {
    const result = await familyPinRequest({scope:'coach',action:'status',token});
    if (!dialog.open) return;
    const setup = result.state === 'setup';
    if (!setup && result.state !== 'login') {
      showCoachPasswordLogin(result.state === 'invalid' ? 'Your saved coach link has expired. Sign in with your coach email and password.' : 'The coach link could not be checked. Sign in with your coach email and password.');
      return;
    }
    const field = (name,label) => `<label>${label}<input name="${name}" type="password" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" required></label>`;
    target.innerHTML = `<form id="coach-pin-form">
      ${field('pin',setup ? 'Create a six-digit PIN' : 'Six-digit PIN')}
      ${setup ? field('confirm','Confirm PIN') : ''}
      <label class="visibility-check"><input type="checkbox" name="remember" ${keepSignedInDefault ? 'checked' : ''}> Keep me signed in on this device</label>
      <div class="actions"><button>${setup ? 'Save PIN and open roster' : 'Open roster'}</button>
      <button type="button" id="copy-coach-link" class="secondary">Copy private sign-in link</button></div>
      <p id="coach-pin-status" role="status"></p>
    </form>`;
    listen('copy-coach-link','click',async () => {
      const link = new URL('#roster/coach/' + token,shareUrl).href;
      const status = $('coach-pin-status');
      try {
        await navigator.clipboard.writeText(link);
        status.textContent = 'Private sign-in link copied. Keep it somewhere only you can access.';
      } catch { status.textContent = 'Clipboard is unavailable. Open your original private link again if needed.'; }
    });
    formAction('coach-pin-form',async data => {
      if (setup && data.pin !== data.confirm) throw new Error('The PINs must match.');
      const login = await familyPinRequest({scope:'coach',action:result.state,token,pin:data.pin,confirm:data.confirm});
      if (login.state !== 'verified') {
        const errors = {wrong:'That PIN did not match.',locked:'Too many attempts. Try again in 15 minutes.',
          invalid:'This link expired or was replaced. Generate a new link in Supabase.',
          login:'This link already has a PIN. Close and reopen the sign-in panel.'};
        throw new Error(errors[login.state] || 'Could not sign in. Try again shortly.');
      }
      const trusted = data.remember === 'on';
      setRemember(trusted);
      await get(db.auth.setSession({access_token:login.access_token,refresh_token:login.refresh_token}));
      safeStorage('sessionStorage','setItem',coachDeviceKey,token);
      if (trusted) safeStorage('localStorage','setItem',coachDeviceKey,token);
      else safeStorage('localStorage','removeItem',coachDeviceKey);
      history.replaceState(null,'','#roster');
      dialog.close();
    },message => { const status = $('coach-pin-status'); if (status) status.textContent = message; });
  } catch {
    if (dialog.open) showCoachPasswordLogin('The coach link could not be checked. Sign in with your coach email and password.');
  }
}

function showCoachPasswordLogin(message='') {
  const target=$('coach-pin-content');
  target.innerHTML=`<p>${escape(message||'Sign in with your coach account email and password.')}</p><form id="coach-password-form" class="coach-password-form">
    <label>Coach email<input name="email" type="email" autocomplete="username" required></label>
    <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
    <label class="visibility-check"><input name="remember" type="checkbox" checked> Keep me signed in on this device</label>
    <button>Sign in to GRIT</button><p id="coach-pin-status" role="status"></p></form>`;
  formAction('coach-password-form',async data=>{
    setRemember(data.remember==='on');
    await get(db.auth.signInWithPassword({email:data.email.trim(),password:data.password}));
    const {session}=await get(db.auth.getSession());
    if(!session||session.user.app_metadata.role!=='coach'){
      await get(db.auth.signOut({scope:'local'}));
      throw new Error('This account does not have coach access.');
    }
    safeStorage('sessionStorage','removeItem',coachDeviceKey);
    safeStorage('localStorage','removeItem',coachDeviceKey);
    history.replaceState(null,'','#roster');
    $('login').close();
  },error=>{const status=$('coach-pin-status');if(status)status.textContent=error;});
}

async function enrollCoachPin(event) {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const {session} = await get(db.auth.getSession());
    if (!session || !isCoach()) throw new Error('Sign in as a coach first.');
    const result = await familyPinRequest({action:'issue-coach'},session.access_token);
    if (result.state !== 'issued') throw new Error('The coach setup link could not be created.');
    await openCoachPin(result.token);
  } catch (error) { if (button.isConnected) announce(explain(error)); }
  finally { button.disabled = false; }
}

listen('account','click', async () => {
  if (!user) { void openCoachPin(); return; }
  $('account').disabled = true;
  try { await get(db.auth.signOut({ scope:'local' })); }
  catch (error) { announce(explain(error)); $('account').disabled = false; }
});
listen('close-login','click', () => $('login').close());
$('login').addEventListener('close', () => $('coach-pin-content').replaceChildren());

let accessGeneration = 0;
db.auth.onAuthStateChange((_event, session) => {
  setTimeout(async () => {
    const next = session?.user || null;
    if (!authReady && !next) {
      authReady = true;
      $('account').disabled = false;
      if (coachLinkToken()) void openCoachPin();
      return;
    }
    if (authReady && next?.id === user?.id && next?.app_metadata?.role === user?.app_metadata?.role) return;
    const generation = ++accessGeneration;
    stopCommandVoice('',true);
    clearAthleteLoginBackdrop();
    user = next;
    if (next?.app_metadata?.role !== 'coach' && next) {
      const isPrivatePortalLink = /^#portal\/(?:access|athlete)\//.test(location.hash);
      if (!isPrivatePortalLink) history.replaceState(null,'','#home');
    }
    profiles = []; selected = ''; pairing = ''; calendarEvents = []; preview = []; planOwner = ''; programTemplateRows=[]; scores = startingScores();
    completedMovements.clear();
    openWorkout = null;
    if ($('workout-fullscreen').open) $('workout-fullscreen').close();
    if ($('dictation-dialog').open) $('dictation-dialog').close();
    if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
    recognition?.abort();
    authReady = true;
    render();
    try {
      await reloadProfiles();
      if (generation === accessGeneration && route() !== 'display') render();
    } catch (error) {
      if (generation === accessGeneration) announce('Athlete profiles could not load. ' + explain(error));
    }
  }, 0);
});
const voice = $('dictation-dialog');
let activeDictation;
let preferLocal = false;
function updateCommandButton() {
  const button=$('quick-mic');
  if (!button) return;
  button.classList.toggle('voice-active',commandListening);
  button.setAttribute('aria-pressed',String(commandListening));
  button.setAttribute('aria-label',commandListening?'Stop hands-free voice control':'Start hands-free voice control');
  button.title=commandListening?'Stop hands-free voice control':'Start hands-free voice control';
}
function stopCommandVoice(message='Voice control is off.', quiet=false) {
  clearTimeout(commandWorkoutTimer);
  commandWorkoutBuffer='';
  commandListening=false;
  const local=commandLocalHandle;
  commandLocalHandle=null;
  local?.cancel();
  const request=commandRecognition;
  commandRecognition=null;
  if (request) {
    request.onresult=request.onerror=request.onend=null;
    try { request.stop(); } catch {}
  }
  updateCommandButton();
  announce(quiet ? '' : message);
}
function startCommandVoice(mode='commands') {
  if (mode==='workout' && commandMode!=='workout') commandWorkoutBuffer='';
  commandMode=mode;
  if (commandListening && commandRecognition) {
    announce(mode==='workout'?'Listening. Describe the workout for the selected athlete.':'Listening for voice commands.');
    return;
  }
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if (!Speech) {
    commandListening=true;
    updateCommandButton();
    let transcript='';
    try {
      commandLocalHandle=startLocalDictation({
        status:message=>announce(message),
        transcript:value=>{ transcript=value; },
        complete:()=>{
          commandLocalHandle=null;
          if (!commandListening) return;
          if (transcript.trim()) handleVoiceCommand(transcript.trim());
          if (commandListening) setTimeout(()=>startCommandVoice(commandMode),250);
        },
        error:message=>{ commandLocalHandle=null; if (commandListening) stopCommandVoice(message); },
      });
      announce('Loading GRIT’s on-device voice control. First use downloads a speech model; keep this page open.');
    } catch {
      stopCommandVoice('Hands-free voice control is unavailable. Allow microphone access or use the workout dictation button.');
    }
    return;
  }
  try {
    const request=new Speech();
    commandRecognition=request;
    commandListening=true;
    request.lang='en-US'; request.continuous=true; request.interimResults=true;
    updateCommandButton();
    announce(mode==='workout'?'Listening for a workout brief. The selected athlete is already attached.':'Listening. Say “go to Performance Anatomy,” “go to an athlete’s profile,” “open an athlete’s training session,” or “create a workout.”');
    request.onresult=event=>{
      if (!commandListening||commandRecognition!==request) return;
      for (let i=event.resultIndex;i<event.results.length;i++) {
        if (event.results[i].isFinal) handleVoiceCommand(event.results[i][0].transcript.trim());
      }
    };
    request.onerror=event=>{
      if (!commandListening||commandRecognition!==request) return;
      if (event.error==='not-allowed'||event.error==='service-not-allowed') {
        stopCommandVoice('Microphone access is blocked. Allow microphone access for GRIT in your browser settings, then tap the microphone again.');
      } else if (event.error!=='no-speech'&&event.error!=='aborted') {
        stopCommandVoice('Voice control stopped: '+event.error+'. Tap the microphone to try again.');
      }
    };
    request.onend=()=>{
      if (!commandListening||commandRecognition!==request) return;
      commandRecognition=null;
      setTimeout(()=>{if(commandListening) startCommandVoice(commandMode);},300);
    };
    request.start();
  } catch {
    stopCommandVoice('Could not start the microphone. Check browser permissions and try again.');
  }
}
function voiceRoute(transcript) {
  const text=transcript.toLowerCase().replace(/[’]/g,"'").replace(/[^\p{L}\p{N}\s']/gu,' ').replace(/\s+/g,' ').trim();
  const navIntent=/\b(?:go to|open|show|navigate to|switch to|take me to|bring up|visit)\b|\b(?:page|screen)\b/.test(text);
  if (!navIntent) return null;
  const routes=[
    ['anatomy',/\b(?:performance anatomy|grit anatomy|anatomy)\b/],
    ['roster',/\b(?:athlete roster|athlete profiles?|roster|profiles)\b/],
    ['session',/\b(?:session floor|live session|coach session)\b/],
    ['program',/\b(?:grit training|training program|workout builder|training page)\b/],
    ['library',/\b(?:exercise vault|exercise library|library)\b/],
    ['lab',/\b(?:performance lab|video lab|performance metrics)\b/],
    ['portal',/\b(?:family portal|family page)\b/],
    ['display',/\b(?:gym display|tv display|television display)\b/],
    ['home',/\b(?:home page|homepage|home)\b/],
  ];
  return routes.find(([,pattern])=>pattern.test(text))?.[0]||null;
}
function normalizeVoiceName(value) {
  return String(value||'').toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/['’]s\b/g,' ').replace(/['’]/g,' ').replace(/[^\p{L}\p{N}\s]/gu,' ')
    .replace(/\s+/g,' ').trim();
}
function voiceWordNear(left,right) {
  if (left===right) return true;
  if (Math.min(left.length,right.length)<5 || Math.abs(left.length-right.length)>1) return false;
  let i=0,j=0,edits=0;
  while(i<left.length&&j<right.length) {
    if(left[i]===right[j]) { i++; j++; continue; }
    if(++edits>1) return false;
    if(left.length===right.length) { i++; j++; }
    else if(left.length>right.length) i++;
    else j++;
  }
  if(i<left.length||j<right.length) edits++;
  return edits<=1;
}
function voiceNamePhraseMatch(spoken,name,allowNear=false) {
  if(!name.length||name.length>spoken.length) return false;
  for(let start=0;start<=spoken.length-name.length;start++) {
    let near=0,matched=true;
    for(let i=0;i<name.length;i++) {
      if(spoken[start+i]===name[i]) continue;
      if(!allowNear||!voiceWordNear(spoken[start+i],name[i])||++near>1) { matched=false; break; }
    }
    if(matched) return true;
  }
  return false;
}
function voiceAthleteDestination(transcript) {
  const normalized=normalizeVoiceName(transcript);
  const spoken=normalized.split(' ').filter(Boolean);
  const navigation=/\b(?:go to|open|show|navigate to|switch to|take me to|bring up|visit)\b/.test(normalized);
  if(!navigation) return null;
  const roster=coached().map(profile=>({profile,words:normalizeVoiceName(profile.display_name).split(' ').filter(Boolean)}));
  if(!roster.length) return null;
  let matched=roster.filter(item=>voiceNamePhraseMatch(spoken,item.words));
  if(!matched.length) matched=roster.filter(item=>voiceNamePhraseMatch(spoken,item.words,true));
  if(!matched.length) {
    const owners=new Map();
    for(const item of roster) for(const word of new Set(item.words)) if(word.length>=3) owners.set(word,(owners.get(word)||0)+1);
    matched=roster.filter(item=>item.words.some(word=>word.length>=3&&owners.get(word)===1&&spoken.includes(word)));
    if(!matched.length&&roster.some(item=>item.words.some(word=>word.length>=3&&spoken.includes(word)))) return {ambiguous:true};
  }
  if(matched.length>1) return {ambiguous:true};
  if(!matched.length) return null;
  const session=/\b(?:training\s+)?session(?:s)?\b|\bworkout floor\b/.test(normalized);
  return { athlete:matched[0].profile, route:session?'session':'roster' };
}
function voiceAnatomyIntent(transcript){
  const text=normalizeVoiceName(transcript);
  if(!/\b(anatomy|point at|highlight|show)\b/.test(text))return null;
  const sport=text.includes('softball')?'softball':text.includes('baseball')?'baseball':/\b(speed|sprint|track|acceleration|agility)\b/.test(text)?'speed':'';
  const movement=/\b(pitch|pitching|pitcher)\b/.test(text)?'pitching':/\b(hit|hitting|batter|batting)\b/.test(text)?'hitting':/\b(field|fielding)\b/.test(text)?'fielding':/\b(catch|catching|catcher)\b/.test(text)?'catching':/\b(acceleration|first step|first step speed)\b/.test(text)?'acceleration':/\b(cutting|change of direction|cod)\b/.test(text)?'cutting':/\b(sprint|sprinting)\b/.test(text)?'sprint':'';
  const muscleAliases={lats:/\b(lats?|latissimus)\b/,glutes:/\b(glutes?|gluteus)\b/,quads:/\b(quads?|quadriceps)\b/,hamstrings:/\b(hamstrings?)\b/,calves:/\b(calves?|calfs?)\b/,core:/\b(core|abs|abdominals?)\b/,hipflexors:/\b(hip flexors?|iliopsoas)\b/,adductors:/\b(adductors?|inner thighs?)\b/,cuff:/\b(rotator cuff|cuff)\b/,forearms:/\b(forearms?)\b/,rearDelts:/\b(rear delts?|posterior deltoids?)\b/,gastrocnemius:/\b(gastrocnemius|gastroc)\b/,soleus:/\b(soleus)\b/,lowback:/\b(low back|lumbar)\b/,delts:/\b(delts?|deltoids?|shoulders?)\b/,back:/\b(back|upper back)\b/,chest:/\b(chest|pecs?|pectorals?)\b/,arms:/\b(arms?|biceps?|triceps?)\b/,serratus:/\b(serratus)\b/};
  const muscle=Object.entries(muscleAliases).find(([,pattern])=>pattern.test(text))?.[0]||'';
  return {sport,movement,muscle};
}
function openVoiceAnatomy(intent){
  if(!intent)return;
  if(route()!=='anatomy')location.hash='#anatomy';
  setTimeout(()=>{
    const sport=$('anatomy-sport'),movement=$('anatomy-movement');
    if(!sport||!movement)return;
    if(intent.sport&&[...sport.options].some(option=>option.value===intent.sport)){
      sport.value=intent.sport;sport.dispatchEvent(new Event('change',{bubbles:true}));
    }
    setTimeout(()=>{
      if(intent.movement&&[...movement.options].some(option=>option.value===intent.movement)){
        movement.value=intent.movement;movement.dispatchEvent(new Event('change',{bubbles:true}));
      }
      if(intent.muscle)setTimeout(()=>$('athlete-map')?.querySelector(`button[data-muscle="${intent.muscle}"]`)?.click(),50);
    },50);
  },route()==='anatomy'?0:100);
}
function openVoiceAthlete(destination) {
  selected=destination.athlete.id;
  const target='#'+destination.route;
  if(location.hash===target) render();
  else location.hash=target;
  announce('Opening '+destination.athlete.display_name+'’s '+(destination.route==='session'?'training session':'athlete profile')+'.');
}
function routeVoiceWorkout(transcript) {
  if (!isCoach()) {
    announce('Workout creation is coach-led. Open GRIT Training to request a multi-week program.');
    if (route() !== 'program') location.hash = '#program';
    return;
  }
  clearTimeout(commandWorkoutTimer);
  commandWorkoutBuffer='';
  pendingVoiceWorkoutText=transcript;
  lastSavedPlan=null;
  commandMode='commands';
  if (route()==='program') render();
  else location.hash='#program';
}
function finishWorkoutVoice() {
  clearTimeout(commandWorkoutTimer);
  const brief=commandWorkoutBuffer.trim();
  commandWorkoutBuffer='';
  commandMode='commands';
  if (brief) {
    announce('Building a workout draft from your brief. Review it before saving.');
    routeVoiceWorkout(brief);
  }
}
function handleVoiceCommand(transcript) {
  const text=transcript.toLowerCase().replace(/[’]/g,"'");
  if (/\b(?:stop listening|turn off (?:the )?microphone|stop voice control|cancel voice control)\b/.test(text)) {
    if (commandMode==='workout') finishWorkoutVoice();
    stopCommandVoice('Voice control is off.');
    return;
  }
  const anatomyIntent=voiceAnatomyIntent(transcript);
  if(anatomyIntent){
    commandMode='commands';commandWorkoutBuffer='';clearTimeout(commandWorkoutTimer);
    openVoiceAnatomy(anatomyIntent);
    announce(`Opening ${anatomyIntent.sport||'sport'} anatomy${anatomyIntent.movement?' · '+anatomyIntent.movement:''}${anatomyIntent.muscle?' · '+muscles[anatomyIntent.muscle][0]:''}.`);
    return;
  }
  const athleteDestination=voiceAthleteDestination(transcript);
  if(athleteDestination?.ambiguous) {
    announce('More than one athlete matches. Say the athlete’s full name, then “profile” or “training session.”');
    return;
  }
  if(athleteDestination) {
    commandMode='commands';
    commandWorkoutBuffer='';
    clearTimeout(commandWorkoutTimer);
    openVoiceAthlete(athleteDestination);
    return;
  }
  const page=voiceRoute(transcript);
  if (page) {
    clearTimeout(commandWorkoutTimer);
    commandWorkoutBuffer='';
    commandMode='commands';
    if (route()!==page) location.hash='#'+page;
    setTimeout(()=>announce('Opening '+names[page]+'.'),80);
    return;
  }
  if (commandMode==='workout') {
    commandWorkoutBuffer += (commandWorkoutBuffer ? ' ' : '') + transcript;
    clearTimeout(commandWorkoutTimer);
    commandWorkoutTimer=setTimeout(finishWorkoutVoice,1800);
    announce('Workout brief captured. Keep speaking, or pause briefly to build the draft.');
    return;
  }
  const workoutRequest=/\b(?:create|generate|build|make|plan)\b/.test(text)&&/\b(?:workout|training program|training block|program)\b/.test(text);
  if (workoutRequest) {
    announce('Building a workout draft from that brief. Review it before saving.');
    routeVoiceWorkout(transcript);
    return;
  }
  announce('I heard “'+transcript+'”. Try a page command or say “create a workout for today.”');
}
function startVoice() {
  if (activeDictation) return;
  const status = $('dictation-status');
  const field = $('dictation-text');
  const start = $('dictation-start'), stop = $('dictation-stop');
  start.disabled = true; stop.disabled = false;
  field.readOnly = true;
  const finish = message => {
    activeDictation = null;
    field.readOnly = false;
    start.disabled = false; stop.disabled = true;
    $('dictation-use').disabled = !field.value.trim();
    status.textContent = message || (field.value.trim() ? 'Dictation finished. Review your words before using them.' : 'Nothing was captured. Try again or type your request.');
  };
  try {
    const callbacks = {
      status:message => { if (voice.open) status.textContent = message; },
      transcript:text => { if (voice.open) field.value = text.slice(0,field.maxLength); },
      complete:() => { if (voice.open) finish(); },
      error:message => { if (voice.open) { preferLocal = true; finish(message); } },
    };
    status.textContent = 'Preparing microphone…';
    activeDictation = (!preferLocal && startNativeDictation(callbacks)) || startLocalDictation(callbacks);
  } catch (error) { finish(explain(error)); }
}
listen('quick-mic','click',()=>commandListening?stopCommandVoice():startCommandVoice('commands'));
listen('dictation-start','click',startVoice);
listen('dictation-stop','click',()=>activeDictation?.stop());
listen('dictation-close','click',()=>voice.close());
voice.addEventListener('close', () => {
  activeDictation?.cancel();
  activeDictation = null;
  $('dictation-text').readOnly = false;
  $('dictation-text').value = '';
});
listen('dictation-text','input',()=>{ $('dictation-use').disabled = !$('dictation-text').value.trim(); });
listen('dictation-use','click', () => {
  const text = $('dictation-text').value.trim();
  if (!text || activeDictation) return;
  voice.close();
  if (route() !== 'program') {
    history.pushState(null,'','#program');
    render();
    window.scrollTo(0,0);
  }
  $('workout-brief').value = text;
  $('generate-brief').click();
});
history.scrollRestoration = 'manual';
render();
window.scrollTo(0,0);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js?v=116').then(() => {
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='grit-notification'&&isFamily()) void refreshFamilyNotificationFeed();
  });
}).catch(() => {});
