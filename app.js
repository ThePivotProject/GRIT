import { invoiceAmount, invoiceCents, invoiceDraft } from './family-records.js?v=22';
import { movementFocus, sessionFocus } from './workout-focus.js?v=19';
import { nextSession } from './appointments.js?v=19';
import { startNativeDictation, startLocalDictation } from './private-dictation.js?v=18';
import { makeTimedWorkout, timedBrief } from './timed-workout.js?v=22';
import { coachCategories, coachExercises } from './coach-exercises.js?v=7';
import { url, key } from './config.js';
import { addedCore, categories, exercises, makePlan, workoutBrief, workoutFocus } from './training.js?v=22';
import { muscles, muscleLoad, muscleCapacity, muscleEngagement, athleteRegions, sportBackRegions, sportMovementFigures, muscleLabels } from './anatomy.js?v=21';
import { oneRepBarSpeed } from './hip-thrust-test.js?v=1';
import { sportAnatomy } from './sports-anatomy.js?v=15';
import { speedSessions, changeOfDirectionGuide } from './speed-sessions.js?v=1';
import { stepsForExercise } from './exercise-instructions.js?v=1';
import { calendarConnect } from './calendar.js';

const rememberKey = 'grit-remember-device';
const homeScreenPromptDismissedKey = 'grit-home-screen-prompt-dismissed';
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
const names = { home:'Home', roster:'Athlete roster', program:'GRIT Training', session:'Session floor',
  library:'Exercise library', anatomy:'GRIT Anatomy', potential:'What you want to become', lab:'Performance Lab', portal:'Family portal', display:'Gym display',
  profile:'Athlete profile', 'athlete-preview':'Athlete view preview' };
const athleteGoalPrompts = [
  ['speed','I want to get faster'],['strength','I want to get stronger'],['quickness','I want to be quicker'],
  ['hitting','I want to hit harder'],['throw-speed','I want to throw faster'],['throw-consistency','I want to throw more consistently'],
];
const athleteThoughtOfTheDay = 'Five years ago, as a kid, would you have looked up to who you are today?';
const birthdayAthleteId = 'ff744571-cd17-4a52-8ee4-c20a18578769';
const madDawgAthleteId = 'c67c87e6-a2fa-4a29-bb86-ad67d260e7b6';
function birthdayBanner(profile) {
  if (profile?.id !== birthdayAthleteId) return '';
  return `<section class="birthday-banner" aria-label="Birthday celebration for Dawsyn">
    <div class="birthday-confetti" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span><span>✧</span></div>
    <div class="birthday-balloons" aria-hidden="true"><span>🎈</span><span>🎈</span><span>🎈</span></div>
    <div class="birthday-message"><span class="eyebrow">TODAY WE CELEBRATE YOU</span><h2>Happy Birthday, D!</h2><p>Wishing you a day full of joy, big smiles, and great things ahead.</p></div>
  </section>`;
}
const route = () => {
  const name = location.hash.slice(1).split('/')[0];
  if (!Object.hasOwn(names,name)) return isAthlete() ? (profiles.length ? 'profile' : 'portal') : 'home';
  if (name==='home' && isAthlete()) return profiles.length ? 'profile' : 'portal';
  if (name==='athlete-preview'&&!isCoach()) return isAthlete()?'profile':user?'portal':'home';
  if (name==='profile') {
    if (!user) return 'home';
    if (isCoach()) {
      if (!coached().length) return 'roster';
      if (!coached().some(item=>item.id===selected)) selected=coached()[0].id;
    } else if (!profiles.length) return 'portal';
    else if (isAthlete()) selected=profiles[0].id;
    else if (!profiles.some(item=>item.id===selected)) selected=profiles[0].id;
  }
  if (user && !isCoach() && ['roster','session','lab','display','athlete-preview'].includes(name)) return isAthlete() ? 'home' : 'portal';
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
let liveSessionReflectionId = '';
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
let scoringRecognition;
let scoringActive = false;
let displayIdentity = { athlete_name:'', athlete_context:'', athlete_photo_url:'', session_title:'', next_session:'', workout_display:[], score_message:'', session_prompt_state:'idle', session_prompts:[], homework_display:[] };
let displayRead = { token: '', lastRequest: 0, state: null };
let timer = { phase:'rest', ends_at:null, seconds:45, feedback:'none' };
const dimensions = {
  effort:'Effort matched to today’s energy and readiness, not volume or hype.',
  attitude:'Willingness to engage, communicate, and keep working with safe adjustments.',
  resilience:'How quickly they reset and re-engage after a hard moment.',
};
const dimensionNames = Object.keys(dimensions);
const dimensionLabels = { effort:'Effort',attitude:'Willingness',resilience:'Resilience' };
const feedbackCopy = { none:'', effort:'Bring purpose to every rep.', focus:'Reset and refocus.', resilience:'Respond. Reset. Keep going.' };
let scoreScale = { max:100, start:50, step:5 };
const startingScores = () => Object.fromEntries(dimensionNames.map(name => [name, scoreScale.start]));
let scores = startingScores();
let scoreAthlete = '';

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('grit-timer') : null;
const isCoach = () => user?.app_metadata?.role === 'coach';
const isAthlete = () => user?.app_metadata?.role === 'athlete';
const isFamily = () => Boolean(user && !isCoach() && !isAthlete());
const isStandaloneApp = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
function familyHomeScreenPrompt() {
  if (!isFamily() || isStandaloneApp() || safeStorage('localStorage','getItem',homeScreenPromptDismissedKey) === 'yes') return '';
  const appleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return `<section class="panel family-install-card" id="family-install-card" aria-labelledby="family-install-title">
    <div class="eyebrow">ONE-TIME SETUP</div><h2 id="family-install-title">Save GRIT to your Home Screen</h2>
    <p>Keep your athlete’s training and progress one tap away. GRIT opens in its own app-style window.</p>
    <div class="actions"><button id="family-install-action" type="button" aria-expanded="false" aria-controls="family-install-steps">Save GRIT to Home Screen</button><button id="family-install-later" type="button" class="secondary">Maybe later</button></div>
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
  return `<section class="panel coach-notifications"><details class="coach-notification-history" open>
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
        <button type="submit">Send urgent or news update</button><p id="coach-notification-status" class="field-help" role="status">Only messages classified as Urgent or News are sent. Homework and regular assignments never send family alerts.</p>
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
  const routeFor = section => previewMode ? `#athlete-preview/${section}` : ({home:'#home',profile:'#profile',training:'#program',progress:'#portal',anatomy:'#anatomy',potential:'#potential',library:'#library'}[section]||'#home');
  const selfBuildLink = routeFor('training');
  const selector = previewMode && isCoach() && includeSelector ? `<label class="athlete-preview-select">Preview athlete<select id="athlete-preview-profile">${coached().map(item=>
    `<option value="${escape(item.id)}" ${item.id===profile?.id?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label>` : '';
  return `${birthdayBanner(profile)}<section class="athlete-home-hero">
    ${previewMode ? `<div class="eyebrow">${isCoach()?'ATHLETE VIEW PREVIEW · COACH TOOLS HIDDEN':'ATHLETE HOME PREVIEW · SAMPLE VIEW'}</div>` : '<div class="eyebrow">YOUR GRIT HOME</div>'}
    ${selector}<div class="athlete-daily-mantra">Expect nothing, appreciate everything.</div><h1>${profile?.display_name ? `<em>${escape(profile.display_name)}.</em>` : 'Your GRIT profile.'}</h1>
    <blockquote>“To give anything less than your best is to sacrifice the gift.”<cite>Steve Prefontaine</cite></blockquote>
  </section>
  <section class="athlete-home-top">
    ${!previewMode ? `<article class="athlete-home-card athlete-update-card" id="athlete-home-updates"><div class="eyebrow">NEW FROM YOUR COACH</div><div class="athlete-update-feed">Loading updates…</div></article>` : ''}
    <article class="athlete-home-card athlete-next" id="athlete-home-next"><div class="eyebrow">NEXT GRIT SESSION</div><p>${previewMode?'Your upcoming session appears here after sign-in.':'Checking your schedule…'}</p></article>
    <article class="athlete-home-card thought-of-day"><div class="eyebrow">THOUGHT OF THE DAY</div><p>${athleteThoughtOfTheDay}</p></article>
    <article class="athlete-home-card athlete-profile-card"><div class="athlete-home-profile-photo"><img id="athlete-home-photo" alt="${escape(profile?.display_name||'Athlete')}" hidden><span id="athlete-home-photo-placeholder">GRIT</span></div>
      <div class="athlete-home-profile-copy"><div class="eyebrow">YOUR ATHLETE PROFILE</div><h2>${escape(profile?.display_name||'Your profile')}</h2>
      <p>${escape([profile?.sport,profile?.position].filter(Boolean).join(' · ')||'Your sport and position')}</p>
      ${profile?.grit_motto ? `<blockquote>${escape(profile.grit_motto)}</blockquote>` : ''}<a href="${routeFor('profile')}">View athlete profile →</a></div></article>
  </section>
  <section class="athlete-home-card athlete-homework-card" id="athlete-homework"><div class="eyebrow">HOMEWORK</div><h2>Build your foundation every day.</h2>
    <p class="field-help">Do this every day, minimum. Make it a discipline. Do it until you look forward to it.</p>
    <div id="athlete-homework-assignment"></div></section>
  ${previewMode ? `<section class="athlete-home-card grit-card-home"><div class="eyebrow">GRIT CARD BUILDER</div><h2>Build someone up.</h2><p class="grit-card-intro">Choose a teammate, write a specific encouragement, and send it to your coach for review. You can ask to share an approved card with their linked family too.</p><p class="field-help">Each athlete can send one card a week. Your coach approves every card before it reaches the athlete or family.</p></section>` : `<section class="athlete-home-card grit-card-home" id="grit-card-home"><div class="eyebrow">GRIT CARD BUILDER</div><h2>Build someone up.</h2><p class="grit-card-intro">Choose a teammate, write a specific encouragement, and send it to your coach for review. You can ask to share an approved card with their linked family too.</p><div id="grit-card-content">Loading this week’s card…</div></section>`}
  <section class="athlete-home-card athlete-progress-notes" id="athlete-home-progress-notes"><div class="eyebrow">YOUR GRIT HISTORY</div><h2>Progress notes</h2>
    <div id="athlete-home-progress-list">${previewMode?'Your dated coaching notes will appear here.':'Loading your notes…'}</div></section>
  ${!previewMode ? `<section class="athlete-home-card grit-level-card"><div class="eyebrow">GRIT LEVEL · COMING SOON</div><h2>Private weekly check-in</h2>
    <p class="grit-level-principle">Your reflection helps shape the future personal GRIT level. The rolling metric is still in development; it is never a rating of your worth or a comparison with another athlete.</p>
    <div id="grit-level-summary">Your private check-in history will appear here.</div>
    <form id="grit-reflection-form" class="grit-reflection-form">
      <p class="field-help">A weekly check-in: rate what you noticed about yourself, 1 = still building, 5 = strong for you. Your written reflection stays private to you and your coach.</p>
      <label>Purposeful effort today<select name="effort" required><option value="">Choose 1–5</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></label>
      <label>Focus in session<select name="focus" required><option value="">Choose 1–5</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></label>
      <label>Discipline when motivation dipped<select name="discipline" required><option value="">Choose 1–5</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></label>
      <label>Hope about your next step<select name="hope" required><option value="">Choose 1–5</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></label>
      <label>How closely did your choices match the person you want to be?<select name="integrity" required><option value="">Choose 1–5</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></label>
      <label>How did you show up for someone else this week?<select name="contribution" required><option value="">Choose 1–5</option>${[1,2,3,4,5].map(n=>`<option value="${n}">${n}</option>`).join('')}</select></label>
      <label>Where did your effort make a difference?<select name="impact_area" required><option value="">Choose one</option><option value="family">Family or home</option><option value="team">Team or training group</option><option value="school">School</option><option value="community">Community</option><option value="self">In my own growth</option><option value="private">I’ll keep that private</option></select></label>
      <label class="grit-impact-note">One action you’re proud of <small>Optional · avoid names or private details</small><textarea name="impact_note" maxlength="500" placeholder="A small way you helped, followed through, or made things better"></textarea></label>
      <label>When effort or focus dipped, how soon did you reset?<select name="reset_speed" required><option value="">Choose one</option>
        <option value="no_dip">It stayed steady</option><option value="next_rep">Next rep</option><option value="within_set">Within the set</option>
        <option value="next_set">Next set</option><option value="later">Later in the session</option><option value="not_yet">Still working on the reset</option></select></label>
      <label>How has life felt this week?<select name="week_context" required><option value="">Choose one</option><option value="lighter">Lighter</option><option value="typical">Typical</option><option value="heavier">Heavier</option><option value="private">I’ll keep that private</option></select></label>
      <button type="submit">Save private check-in</button><p class="field-help" id="grit-reflection-status" role="status">Your check-ins are visible only to you and your coach.</p>
    </form></section>` : `<section class="athlete-home-card grit-level-card"><div class="eyebrow">GRIT LEVEL · COMING SOON</div><h2>Private weekly check-in</h2><p class="grit-level-principle">The rolling personal GRIT metric is still in development. This reflection is private and is never compared with another athlete.</p><div class="field-help">The athlete can complete a weekly reflection here. Private responses are visible only to the athlete and coach.</div></section>`}
  <section class="athlete-home-card athlete-training-card"><div class="row"><div><div class="eyebrow">YOUR TRAINING</div><h2>What you’re working on</h2></div><a href="${routeFor('progress')}">Full week →</a></div>
    <div id="athlete-home-training"><p>${previewMode?'Your coach-assigned workout will appear here.':'Loading assigned training…'}</p></div></section>
  <section class="athlete-home-links" aria-label="Athlete resources">
    <a class="athlete-home-card" href="${selfBuildLink}"><span class="eyebrow">TRAIN WITH A PLAN</span><strong>Request a workout or program <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('progress')}"><span class="eyebrow">YOUR PROGRESS</span><strong>Training, results and shared notes <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('anatomy')}"><span class="eyebrow">PERFORMANCE ANATOMY</span><strong>Understand how you move <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('potential')}"><span class="eyebrow">YOUR NEXT GOAL</span><strong>What do you want to become? <span>→</span></strong></a>
    <a class="athlete-home-card" href="${routeFor('library')}"><span class="eyebrow">EXERCISE VAULT</span><strong>Explore the movements <span>→</span></strong></a>
  </section>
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
    <header class="potential-hero"><div class="eyebrow">YOUR NEXT STEP</div><h1>What do you want to <em>become?</em></h1>
      <p>Choose a direction that matters to you. Explore a few ways to start, then work with your GRIT coach to make a plan for your sport, your season, and your body. These are options to discuss with your coach, not a list to complete all at once.</p>
      <div class="potential-tags"><span>Get faster</span><span>Get stronger</span><span>Move quicker</span><span>Hit harder</span><span>Throw faster</span><span>Build consistency</span></div>
    </header>
    <div class="potential-goals">${goals.map((goal,index)=>`<details class="potential-goal" id="goal-${goal.id}" ${goal.id===(requestedGoal||'speed')?'open':''}>
      <summary><span class="potential-index">0${index+1}</span><span><span class="eyebrow">${goal.tag}</span><strong>${goal.title}</strong></span><span class="potential-toggle" aria-hidden="true">+</span></summary>
      <div class="potential-goal-body"><p>${goal.intro}</p><div class="potential-movements">${goal.moves.map(move=>`<article class="potential-movement"><div class="eyebrow">${move[0]}</div><h3>${move[1]}</h3><p>${move[2]}</p><p class="potential-muscles"><strong>Focus:</strong> ${move[3]}</p><a href="${relatedAnatomyHref(goal,move)}">Explore ${escape(move[3].split(',')[0])} in ${escape(goal.title.toLowerCase())} →</a></article>`).join('')}</div>
      </div></details>`).join('')}</div>
    <section class="potential-coach-callout"><div class="eyebrow">MAKE IT YOUR PLAN</div><h2>Two focused weeks can build momentum.</h2>
      <p>Consistent, intentional practice can help you find a rhythm and notice early progress. Every athlete develops at a different pace, so choose the right starting point and progression with your coach.</p>
      <p class="potential-framework">GRIT gives you a framework. Your choices and consistent effort carry that work into the rest of your week.</p>
      <div class="actions"><a class="button" href="${previewMode?'#athlete-preview/training':'#program'}">Build a plan with your coach →</a><a class="button secondary" href="${previewMode?'#athlete-preview/library':'#library'}">Explore the exercise vault</a></div>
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
  return `<section class="grit-guest-page">
    <section class="performance-hero grit-guest-hero"><div class="eyebrow">A PIVOT PROJECT</div>
      <h1 class="hero-brand-lockup"><span class="hero-brand-article">THE</span><span class="grit-wordmark">GRIT<span>.</span></span></h1>
      <p class="guest-definition"><strong>Goal-based Rapid Individualized Training.</strong> A coach-led framework for athletes to develop through purposeful training and consistent action.</p>
      <div class="actions"><button type="button" data-guest-scroll="grit-formats">Explore the GRIT formats</button><button class="secondary" type="button" data-guest-scroll="is-grit-for-me">Is GRIT a fit?</button><a class="button athlete-guest-login" href="#portal">Athlete &amp; family sign in</a></div>
      <p class="guest-access-note">Athletes and families: use your coach’s private access link to set up or enter your PIN. Coach sign-in is for GRIT staff.</p>
    </section>
    <section class="grit-guest-section panel" id="what-is-grit"><div class="eyebrow">WHAT IS THE GRIT?</div><h2>A training framework with a mindset core.</h2>
      <p>The program has a physical exterior, but the heart of GRIT is mindset. It gives athletes a framework to build discipline, develop resilience and elasticity, and pursue their highest potential in sport and in the way they show up for family and community.</p>
      <p>GRIT is also about the third, fourth, and fifth dimensions of staying ahead: not only operating within action, but more so reaction.</p>
    </section>
    <section class="grit-guest-section" id="grit-formats"><div class="eyebrow">FOUR WAYS TO TRAIN</div><h2>Find the GRIT format that fits.</h2><div class="grit-format-grid">
      <article class="grit-format-card"><span>01</span><h3>GRIT One-on-One · OG</h3><p>The original, highly individualized format. Training is tailored to one athlete’s goals, sport, position, and development needs.</p></article>
      <article class="grit-format-card"><span>02</span><h3>GRIT on Turf</h3><p>Specialized speed, velocity, acceleration, and acute change-of-direction training.</p></article>
      <article class="grit-format-card"><span>03</span><h3>GRIT Duo</h3><p>Two or more athletes train together, learn from each other, and draw on one another’s strengths and weaknesses.</p></article>
      <article class="grit-format-card"><span>04</span><h3>GRIT Team</h3><p>A team-based format that brings the GRIT framework to a whole team.</p></article>
    </div></section>
    <section class="grit-guest-section panel" id="is-grit-for-me"><div class="eyebrow">IS GRIT A FIT?</div><h2>Could GRIT benefit me or my athlete?</h2>
      <p>GRIT may be a fit for an athlete who wants individualized or group training, is ready to work consistently, and wants to build both sport performance and the mindset to meet challenges with discipline and resilience.</p>
      <p>Each athlete’s needs are different. A GRIT coach can help families understand which format and training focus make sense for their athlete.</p>
      <p class="guest-access-note">To learn about training or request access, contact your GRIT coach directly.</p>
    </section>
    <section class="grit-guest-section panel potential-guest-link"><div class="eyebrow">ATHLETE GOALS</div><h2>What do you want to become?</h2><p>Explore practical starting points for speed, strength, change of direction, hitting power, and throwing.</p><a class="button" href="#potential">Explore goals →</a></section>
  </section>`;
}
function home() {
  if (isAthlete()) return athleteHomeMarkup(profiles[0]);
  if (!user) return guestHome();
  return `<section class="performance-hero">
    <h1 class="hero-brand-lockup"><span class="hero-brand-article">THE</span><span class="grit-wordmark">GRIT<span>.</span></span><span class="hero-brand-parent">A PIVOT PROJECT</span></h1>
    <figure class="hero-quote">
      <blockquote class="hero-motto">“To give anything less than your best is to sacrifice the gift.”</blockquote>
      <figcaption>Steve Prefontaine</figcaption>
    </figure>
    <div class="actions">${isCoach() ? '<a class="button" href="#session">Open session floor</a><a class="button secondary" href="#program">Coach workout studio →</a>' :
      user ? '<a class="button" href="#portal">Request training →</a>' : '<button id="home-login">Sign in to GRIT</button>'}</div>
  </section>
  ${familyHomeScreenPrompt()}
  ${coachNotificationsMarkup()}
  ${isCoach() ? `<details class="coach-home-disclosure coach-today-disclosure"><summary><span><span class="eyebrow">COACH OVERVIEW</span><strong>Today’s GRIT sessions</strong></span><span id="today-session-count" class="disclosure-hint">Loading today’s schedule…</span></summary>
      <div class="coach-disclosure-body"><div class="actions"><a class="button secondary" href="#athlete-preview">Preview athlete home</a><a class="button secondary" href="#session">Open session floor</a></div>
        <ul id="today-sessions" class="list today-session-list" aria-live="polite"><li>Loading today’s sessions…</li></ul></div>
    </details>
    <details class="coach-home-disclosure coach-week"><summary><span><span class="eyebrow">LOOK AHEAD</span><strong>GRIT this week</strong></span><span id="week-session-count" class="disclosure-hint">Loading schedule…</span></summary>
      <div id="week-sessions" class="week-session-days coach-disclosure-body" aria-live="polite"><p>Loading this week’s sessions…</p></div>
    </details>
    <details class="coach-home-disclosure coach-program-requests"><summary><span><span class="eyebrow">COACH WORKFLOW</span><strong>Training requests</strong></span><span class="disclosure-hint">Review</span></summary><div id="coach-program-request-list" class="coach-disclosure-body">Loading requests…</div></details>
    <details class="coach-home-disclosure coach-grit-card-review"><summary><span><span class="eyebrow">COMMUNITY</span><strong>GRIT Cards to review</strong></span><span class="disclosure-hint">Review</span></summary>
      <div class="coach-disclosure-body"><p>Athletes write one card from Athlete Home each week. Submitted messages stay private until you approve them for the selected teammate.</p>
        <div id="coach-grit-card-list">Loading submitted cards…</div></div></details>
    <details class="coach-home-disclosure coach-tool-links"><summary><span><span class="eyebrow">QUICK ACCESS</span><strong>Coach tools</strong></span><span class="disclosure-hint">Roster · training · anatomy</span></summary><div class="landing-links coach-disclosure-body">` : '<div class="landing-links">'}
    <a class="panel landing-card" href="#program"><span class="eyebrow">GRIT TRAINING</span><h2>Your week in GRIT</h2><span>Open your training plan →</span></a>
    <a class="panel landing-card" href="${isCoach() ? '#roster' : '#portal'}"><span class="eyebrow">ATHLETE PROFILES</span>
      <h2>${isCoach() ? 'Manage your roster' : 'Training and progress'}</h2><span>${isCoach() ? 'Open athlete roster' : 'Open family portal'} →</span></a>
    <a class="panel landing-card" href="#anatomy"><span class="eyebrow">GRIT ANATOMY</span><h2>Know what powers it</h2><span>Open movement guides →</span></a>
  </div>${isCoach()?'</details>':''}`;
}
function athletePreview() {
  if (!isCoach()) return guestHome();
  if (!coached().some(item=>item.id===selected)) selected=coached()[0]?.id||'';
  const profile=coached().find(item=>item.id===selected);
  const section=['home','profile','training','progress','anatomy','potential','library'].includes(location.hash.split('/')[1])?location.hash.split('/')[1]:'home';
  let content='';
  if(!profile) content='<section class="panel"><h2>No athlete profiles yet</h2><p>Add an athlete to your roster to preview the athlete app.</p></section>';
  else if(section==='home') content=athleteHomeMarkup(profile,true,false);
  else if(section==='profile') content=athleteProfile(true);
  else if(section==='training') content=athleteTraining(true);
  else if(section==='progress') content=athleteProgressPreview(profile);
  else if(section==='anatomy') content=anatomyView(true);
  else if(section==='potential') content=potentialView(true);
  else content=library(true);
  return `<section class="athlete-preview-shell"><header class="athlete-preview-heading"><div><div class="eyebrow">COACH PREVIEW · ATHLETE ACCESS</div><h1>What athletes can see</h1><p>Previewing ${escape(profile?.display_name||'your roster')}. Coach controls and family payment tools are hidden.</p></div>
    <label class="athlete-preview-select">Preview athlete<select id="athlete-preview-profile">${coached().map(item=>`<option value="${escape(item.id)}" ${item.id===profile?.id?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label></header>
    <div class="athlete-preview-content">${content}</div><a class="athlete-preview-exit" href="#home">Return to coach home →</a></section>`;
}
function athleteProgressPreview(profile) {
  return `<section class="feature-heading"><div class="eyebrow">ATHLETE VIEW</div><h1 class="page-title">Your <em>GRIT progress</em></h1><p>Your training, measurements, coach notes, and reflections.</p></section>
    <section id="athlete-preview-next" class="panel next-session"><div class="eyebrow">NEXT GRIT SESSION</div><p>Loading your schedule…</p></section>
    <section id="athlete-preview-homework" class="panel homework-card"><div class="eyebrow">SESSION HOMEWORK</div><p>Loading session homework…</p></section>
    <section class="panel athlete-progress-notes"><div class="eyebrow">GRIT NOTES</div><h2>Progress notes from your coach</h2><div id="athlete-preview-notes">Loading your notes…</div></section>
    <section class="panel"><h2>Assigned training</h2><div id="athlete-preview-plans">Loading your training…</div></section>
    <div class="grid"><section class="panel"><h2>Performance measurements</h2><div id="athlete-preview-metrics">Loading measurements…</div></section>
    <section class="panel"><h2>GRIT progress</h2><div id="athlete-preview-scores">Loading session scores…</div></section>
    <section class="panel"><h2>Shared progress notes</h2><div id="athlete-preview-shared-notes">Loading shared notes…</div></section></div>`;
}
const PERSONAL_BESTS = [
  ['pitch_velocity','Pitch velocity','mph'],['broad_jump','Broad jump','in'],['bat_swing_speed','Bat swing speed','mph'],
  ['hitter_velocity','Hitter velocity','mph'],['home_to_first','Home to first','s'],['home_to_home','Home to home','s'],
  ['shuttle_5_10_5','5-10-5 shuttle','s'],['dash_20_yard','20-yard dash','s'],['dash_40_yard','40-yard dash','s'],['vertical_jump','Vertical jump','in'],
];
function athleteProfile(readOnlyPreview=false) {
  const profile=profiles.find(item=>item.id===selected);
  if (!profile) return heading('Athlete profile','No linked athlete profile is available for this account.') + '<section class="panel">Return to the Family Portal to check linked profiles.</section>';
  const editable=!readOnlyPreview&&(isCoach()||isAthlete());
  const profilePicker=isFamily()&&profiles.length>1?`<label class="profile-athlete-picker">Athlete<select id="profile-athlete-select">${profiles.map(item=>`<option value="${escape(item.id)}" ${item.id===profile.id?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label>`:'';
  const bestCards=PERSONAL_BESTS.map(([key,label,unit])=>`<label class="personal-best-card"><span>${label}</span><span class="personal-best-entry"><input name="value_${key}" type="number" min="0.01" step="0.01" inputmode="decimal" aria-label="${label} value" ${editable?'':'disabled'}><b>${unit}</b></span><span class="personal-best-date-label">Date achieved</span><input name="date_${key}" type="date" aria-label="${label} date achieved" ${editable?'':'disabled'}></label>`).join('');
  return `<section class="athlete-profile-page">
    ${birthdayBanner(profile)}
    <header class="athlete-profile-hero athlete-profile-view-hero">
      <div class="athlete-profile-large-photo"><img id="athlete-profile-photo" alt="${escape(profile.display_name)}" hidden><span id="athlete-profile-photo-placeholder">GRIT</span></div>
      <div class="athlete-profile-identity"><div class="eyebrow">ATHLETE PROFILE</div>${profilePicker}<div class="athlete-daily-mantra">Expect nothing, appreciate everything.</div><h1>${escape(profile.display_name)}</h1>
        <p class="athlete-profile-sport">${escape([profile.sport,profile.position].filter(Boolean).join(' · ')||'Sport and position')}</p>
        <div class="eyebrow profile-motto-label">ATHLETE MOTTO</div><blockquote>${escape(profile.grit_motto||'A personal reminder for the work ahead.')}</blockquote>
        ${isCoach()&&!readOnlyPreview?'<a class="button secondary" href="#roster">Edit athlete identity and upload photo</a>':''}
      </div>
    </header>
    ${!readOnlyPreview ? `<section id="athlete-profile-updates" class="panel athlete-update-card"><div class="eyebrow">NEW FROM YOUR COACH</div><div class="athlete-update-feed">Loading updates…</div></section>` : ''}
    <section id="athlete-profile-next" class="panel next-session" aria-live="polite"><div class="eyebrow">NEXT GRIT SESSION</div><p>Loading calendar…</p></section>
    <section class="panel thought-of-day"><div class="eyebrow">THOUGHT OF THE DAY</div><p>${athleteThoughtOfTheDay}</p></section>
    <section class="panel profile-training-shortcut"><div><div class="eyebrow">MY WEEK IN GRIT</div><strong>Ready for your next step?</strong></div><a class="button" href="#program">Take me to training <span aria-hidden="true">→</span></a></section>
    <section class="panel athlete-profile-section grit-level-coming-soon"><div class="eyebrow">PERSONAL GRIT LEVEL · COMING SOON</div>
      <h2>Discipline and consistency move you toward your potential.</h2>
      <p>Your private GRIT Level will reflect how you respond to adversity over time: effort, willingness, follow-through, and how you reset when things get hard. It will track your own growth, never rank you against another athlete.</p>
      <p class="field-help">Talent can put you on the radar. Discipline and consistency help you reach your potential and keep growing.</p>
    </section>
    ${isAthlete()||readOnlyPreview?`<section class="profile-photo-upload panel"><div><div class="eyebrow">MAKE IT YOURS</div><h2>Your profile photo</h2><p>Your photo appears on your profile and live session display.</p></div><form id="athlete-profile-photo-form"><label>Choose a photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" ${readOnlyPreview?'disabled':'required'}></label><button type="submit" ${readOnlyPreview?'disabled':''}>Upload photo</button><p id="athlete-profile-photo-status" class="field-help" role="status">${readOnlyPreview?'Athletes can upload a profile photo from this page.':'JPG, PNG, WebP, or HEIC · Max 5 MB.'}</p></form></section>`:''}
    <section class="panel athlete-profile-section personal-best-section"><div class="row"><div><div class="eyebrow">PERSONAL RECORDS</div><h2>${escape(profile.display_name)}’s personal bests</h2></div><p class="field-help">Add a result when it’s earned, with the date it was achieved.</p></div>
      <form id="athlete-personal-bests-form" data-athlete="${escape(profile.id)}"><div class="athlete-best-grid">${bestCards}</div>
      ${editable?'<div class="actions profile-save-actions"><button type="submit">Save personal bests</button><p class="field-help" id="athlete-personal-bests-status" role="status">Leave fields blank until you have a result to record.</p></div>':'<p class="field-help">Personal records are shared with your coach and linked family.</p>'}</form>
    </section>
    <section class="panel athlete-profile-section future-plans-section"><div class="eyebrow">LOOKING AHEAD</div><h2>Future plans</h2><p>What are you working toward? Add a school, team, or other goal you want to keep in view.</p>
      <form id="athlete-future-plans-form" data-athlete="${escape(profile.id)}"><label class="future-plans-field">My future plans<textarea name="future_plans" maxlength="1000" placeholder="I want to play college at…" ${editable?'':'disabled'}></textarea></label>
      ${editable?'<button type="submit">Save future plans</button><p class="field-help" id="athlete-future-plans-status" role="status"></p>':''}</form>
    </section>
    <a class="button secondary" href="${readOnlyPreview?'#athlete-preview/home':isCoach()?'#roster':isAthlete()?'#home':'#portal'}">${readOnlyPreview?'Back to athlete home':isCoach()?'Back to athlete roster':isAthlete()?'Back to athlete home':'Back to Family Portal'}</a>
  </section>`;
}
async function bindAthleteProfile(readOnlyPreview=false) {
  const profile=profiles.find(item=>item.id===selected);
  if(!profile)return;
  void showNextSession(profile.id,$('athlete-profile-next'));
  if(!readOnlyPreview) void loadAthleteUpdates(profile.id,$('athlete-profile-updates'));
  const image=$('athlete-profile-photo');
  if(image){image.dataset.athlete=profile.id;void profilePhoto(profile,image,$('athlete-profile-photo-placeholder'));}
  const photoForm=$('athlete-profile-photo-form');
  if(photoForm&&!readOnlyPreview) formAction('athlete-profile-photo-form',async(data,form)=>{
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
      await get(db.from('grit_athlete_personal_bests').upsert(rows,{onConflict:'athlete_id,test'}));
      if(form.isConnected)$('athlete-personal-bests-status').textContent='Personal bests saved.';
    },message=>{if($('athlete-personal-bests-status'))$('athlete-personal-bests-status').textContent=message;});
  }
  const futureForm=$('athlete-future-plans-form');
  if(futureForm){
    try{const details=await get(db.from('grit_athlete_profile_details').select('future_plans').eq('athlete_id',profile.id).maybeSingle());if(futureForm.isConnected)futureForm.elements.future_plans.value=details?.future_plans||'';}
    catch(error){const status=$('athlete-future-plans-status');if(status)status.textContent=`Could not load future plans: ${explain(error)}`;}
    if(!readOnlyPreview&&(isCoach()||isAthlete()))formAction('athlete-future-plans-form',async(data,form)=>{
      await get(db.from('grit_athlete_profile_details').upsert({athlete_id:profile.id,future_plans:String(data.future_plans||'').trim(),updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'athlete_id'}));
      if(form.isConnected)$('athlete-future-plans-status').textContent='Future plans saved.';
    },message=>{if($('athlete-future-plans-status'))$('athlete-future-plans-status').textContent=message;});
  }
}
async function bindAthleteHome(profile, previewMode = false) {
  const id=profile?.id;
  if (!id) return;
  const image=$('athlete-home-photo');
  if (image) { image.dataset.athlete=id; void profilePhoto(profile,image,$('athlete-home-photo-placeholder')); }
  void showNextSession(id,$('athlete-home-next'));
  if(!previewMode) void loadAthleteUpdates(id,$('athlete-home-updates'));
  void showImportedProgressNotes(id,$('athlete-home-progress-list'));
  if (!previewMode && isAthlete()) {
    void loadGritLevel(id,$('grit-level-summary'));
    void loadGritCard(id,$('grit-card-content'),true);
    const reflectionForm=$('grit-reflection-form');
    if(reflectionForm) {
      reflectionForm.dataset.athlete=id;
      const status=$('grit-reflection-status');
      get(db.from('grit_self_reflections').select('id').eq('athlete_id',id).eq('week_start',gritWeekStart()).maybeSingle())
        .then(existing=>{
          if(!reflectionForm.isConnected||reflectionForm.dataset.athlete!==id)return;
          reflectionForm.hidden=Boolean(existing);
          if(existing&&status)status.textContent='Your private check-in is saved for this week. Come back next week to reflect again.';
        }).catch(error=>{if(reflectionForm.isConnected&&status)status.textContent='Weekly check-in status could not be loaded. '+explain(error);});
    }
    formAction('grit-reflection-form',async(data,form)=>{
      if (!isAthlete() || profiles[0]?.id !== id) throw new Error('Your athlete profile is not active. Sign in again and retry.');
      const value=key=>Number(data[key]);
      await get(db.from('grit_self_reflections').insert({athlete_id:id,week_start:gritWeekStart(),effort:value('effort'),focus:value('focus'),discipline:value('discipline'),hope:value('hope'),
        integrity:value('integrity'),contribution:value('contribution'),impact_area:data.impact_area,impact_note:String(data.impact_note||'').trim()||null,
        reset_speed:data.reset_speed,week_context:data.week_context}));
      form.reset();
      form.hidden=true;
      await loadGritLevel(id,$('grit-level-summary'));
      const status=$('grit-reflection-status');
      if(status) status.textContent='Saved privately for this week. Your personal trend updates as you check in.';
    },message=>{const status=$('grit-reflection-status');if(status)status.textContent=message;});
  }
  void loadSessionHomework(id,$('athlete-homework-assignment'),!previewMode && isAthlete());
  const training=$('athlete-home-training');
  if (!training) return;
  training.dataset.athlete=id;
  try {
    const plans=await readSchedule(id);
    if (!training.isConnected||training.dataset.athlete!==id) return;
    const nextIndex=plans.findIndex(plan=>plan.scheduled_on>=today());
    const current=plans[nextIndex<0?plans.length-1:nextIndex];
    training.innerHTML=current ? compactWorkoutMarkup(current.title,current.scheduled_on,current.exercises,'compact-workout athlete-current-workout')
      : '<p>No workout has been assigned yet. Your coach will add it here.</p>';
  } catch(error) {
    if(training.isConnected&&training.dataset.athlete===id) training.textContent='Your assigned training could not be loaded. '+explain(error);
  }
  if (previewMode) listen('athlete-preview-profile','change',event=>{selected=event.target.value;render();});
}
function bindAthletePreview() {
  const profile=coached().find(item=>item.id===selected);
  listen('athlete-preview-profile','change',event=>{selected=event.target.value;render();});
  const section=location.hash.split('/')[1]||'home';
  if(!profile)return;
  if(section==='home') void bindAthleteHome(profile,true);
  if(section==='profile') void bindAthleteProfile(true);
  if(section==='anatomy') bindAnatomy(true);
  if(section==='library') bindLibrary(true);
  if(section==='progress') void bindAthleteProgressPreview(profile);
}
async function bindAthleteProgressPreview(profile) {
  const id=profile.id;
  for(const target of [$('athlete-preview-next'),$('athlete-preview-homework'),$('athlete-preview-plans'),$('athlete-preview-metrics'),$('athlete-preview-scores'),$('athlete-preview-notes'),$('athlete-preview-shared-notes')]) if(target)target.dataset.athlete=id;
  void showNextSession(id,$('athlete-preview-next'));
  void loadSessionHomework(id,$('athlete-preview-homework'),false);
  void showImportedProgressNotes(id,$('athlete-preview-notes'));
  try {
    const [plans,metrics,scores,notes]=await Promise.all([
      readSchedule(id),
      get(db.from('grit_metrics').select('test,value,unit,measured_at').eq('athlete_id',id).order('measured_at',{ascending:false}).limit(30)),
      get(db.from('grit_session_logs').select(scoreColumns).eq('athlete_id',id).order('logged_at',{ascending:false}).limit(20)),
      familyNotesRequest(id),
    ]);
    if(!document.querySelector('.athlete-preview-content')||profiles.find(item=>item.id===id)?.id!==selected)return;
    const planTarget=$('athlete-preview-plans');
    if(planTarget)planTarget.innerHTML=plans.length?planRows(plans,false):'<p>No sessions assigned yet.</p>';
    const metricTarget=$('athlete-preview-metrics');
    if(metricTarget)metricTarget.innerHTML=metrics.length?`<ul class="list">${metrics.map(item=>`<li><strong>${escape(item.test)}</strong><small>${escape(item.value)} ${escape(item.unit)} · ${fmt(item.measured_at)}</small></li>`).join('')}</ul>`:'<p>No results recorded yet.</p>';
    const scoreTarget=$('athlete-preview-scores');if(scoreTarget)scoreTarget.innerHTML=scoreHistory(scores);
    const notesTarget=$('athlete-preview-shared-notes');if(notesTarget)notesTarget.innerHTML=sharedNotesMarkup(notes);
  } catch(error) {
    for(const id of ['athlete-preview-plans','athlete-preview-metrics','athlete-preview-scores','athlete-preview-shared-notes']) {
      const target=$(id);if(target?.isConnected)target.textContent='Progress could not be loaded. '+explain(error);
    }
  }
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
  if(!user) {
    document.querySelectorAll('[data-guest-scroll]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.guestScroll)?.scrollIntoView({behavior:'smooth',block:'start'})));
    return;
  }
  listen('home-login','click',()=>openCoachPin());
  bindFamilyHomeScreenPrompt();
  if (isCoach()) { void loadCoachGritCards(); void loadCoachProgramRequests(); bindCoachNotifications(); }
  if (isAthlete()) { void bindAthleteHome(profiles[0]); return; }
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
    }).join('')}</ul>`:'<p>No urgent updates or news yet. Regular homework and assignments stay in the athlete’s app.</p>';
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
function roster() {
  const roster = coached();
  if (!selected || !roster.some(item=>item.id===selected)) selected = roster[0]?.id || '';
  const current = roster.find(item=>item.id===selected);
  const options = roster.map(a=>`<option value="${escape(a.id)}" ${a.id===selected?'selected':''}>${escape(a.display_name)}</option>`).join('');
  return `<section class="feature-heading roster-heading"><div class="eyebrow">ATHLETE PROFILES</div>
    ${heading('Athlete profiles', 'Choose one athlete to review their training identity, goals, and next session.')}
    ${shareButton} ${isCoach() ? '<button type="button" class="secondary" id="enroll-coach-pin">Set or reset my PIN</button>' : ''}
  </section>
  ${isCoach() ? `<section class="panel athlete-switcher"><div class="row"><label>Choose athlete<select id="roster-athlete"><option value="">Choose an athlete</option>${options}<option value="__new">+ Add athlete</option></select></label>
    <div class="actions profile-hero-actions"><a class="button secondary" id="roster-open-profile" href="#profile" ${current?'':'hidden'}>Preview athlete profile</a><a class="button" id="roster-create-workout" href="#program" ${current?'':'hidden'}>Create workout</a>
    <a class="button secondary" id="roster-open-session" href="#session" ${current?'':'hidden'}>Open live session</a></div></div>
  </section>
  <section class="panel athlete-profile-card" id="athlete-profile-card"><div class="athlete-profile-hero">
    <div class="athlete-photo-wrap"><img id="athlete-photo-preview" alt="Athlete profile photo" hidden><span id="athlete-photo-placeholder" aria-hidden="true">GRIT</span></div>
    <div><div class="eyebrow">ATHLETE PROFILE</div><h2 id="profile-title">${escape(current?.display_name||'New athlete')}</h2>
      <p id="profile-identity">${escape([current?.sport,current?.position].filter(Boolean).join(' · ') || 'Sport and position')}</p>
      <blockquote id="profile-motto">${escape(current?.grit_motto||'Add a personal GRIT motto.')}</blockquote></div>
  </div><div id="roster-next" class="next-session" hidden></div>
    <section class="assigned-workouts"><div class="eyebrow">ATHLETE TRAINING</div><h3>Assigned workouts</h3><div id="roster-assigned-plans" role="status">Choose an athlete to load saved workouts.</div></section>
    <section class="coach-athlete-drafts"><div class="eyebrow">ATHLETE-BUILT DRAFTS · COACH VIEW</div><p class="field-help">Personal drafts stay separate from assigned training. Review them here before choosing whether to use anything.</p><div id="coach-athlete-drafts">Choose an athlete to load personal drafts.</div></section>
    <section class="homework-assignment coach-homework-review"><div class="eyebrow">HOMEWORK</div><div id="roster-homework-assignment">Choose an athlete to review assigned homework and session closeouts.</div>
      <details class="profile-disclosure" id="coach-homework-disclosure"><summary>Assign homework independently</summary>
        <form id="coach-homework-form" hidden>
          <label>Movement<select name="movement" required><option value="">Choose one movement</option>${workoutPicker.map(ex=>`<option value="${escape(ex.name)}">${escape(ex.name)}</option>`).join('')}</select></label>
          <div class="homework-tier-grid">
            <fieldset class="homework-tier"><legend>Have fun</legend><label>Sets<input name="fun_sets" type="number" min="1" max="5" value="1" required></label><label>Reps or time<input name="fun_reps" maxlength="40" value="5 quality reps" required></label></fieldset>
            <fieldset class="homework-tier"><legend>Get better</legend><label>Sets<input name="better_sets" type="number" min="1" max="5" value="2" required></label><label>Reps or time<input name="better_reps" maxlength="40" value="6 quality reps" required></label></fieldset>
            <fieldset class="homework-tier"><legend>Be gritty</legend><label>Sets<input name="gritty_sets" type="number" min="1" max="5" value="3" required></label><label>Reps or time<input name="gritty_reps" maxlength="40" value="8 quality reps" required></label></fieldset>
          </div>
          <label>Due date<input name="due_on" type="date" value="${today(7)}" required></label>
          <button type="submit">Assign homework</button><p id="coach-homework-status" class="field-help" role="status"></p>
        </form>
      </details>
    </section>
    <details class="profile-disclosure"><summary>Edit profile and development focus</summary><form id="profile-form"><input type="hidden" name="id" value="${escape(current?.id||'')}">
      <div class="program-fields"><label>Display name<input maxlength="100" name="name" required value="${escape(current?.display_name||'')}"></label>
      <label>Sport<input maxlength="100" name="sport" value="${escape(current?.sport||'')}"></label>
      <label>Position or event<input maxlength="100" name="position" value="${escape(current?.position||'')}"></label>
      <label>Personal GRIT motto<input maxlength="180" name="motto" value="${escape(current?.grit_motto||'')}"></label></div>
      <label>Profile photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>
      <div class="program-fields"><label>Shared training goals<textarea maxlength="1000" name="goals">${escape(current?.goals||'')}</textarea></label>
      <label>Strengths<textarea maxlength="1000" name="strengths">${escape(current?.strengths||'')}</textarea></label>
      <label>Development focus<textarea maxlength="1000" name="development_focus">${escape(current?.development_focus||'')}</textarea></label></div>
      <div class="actions"><button>Save changes</button><button type="button" class="secondary" id="profile-dictate">Dictate goals</button></div></form></details>
    <details class="profile-disclosure"><summary>Progress notes and coaching notes</summary>
      <section class="coach-paste-progress"><h3>Paste notes from Google Docs</h3><p class="field-help">Paste the note text here to keep it inside GRIT. The original text is saved as a dated entry on the athlete’s profile and shared with linked families.</p>
        <form id="coach-google-notes-form" hidden><label>Note date<input type="date" name="note_date" value="${today()}" required></label>
          <label>Heading<input name="title" maxlength="200" value="GRIT Progress Notes" required></label>
          <label>Paste note text<textarea name="body" maxlength="16000" rows="7" placeholder="Paste the progress note text from Google Docs" required></textarea></label>
          <button type="submit">Save notes to athlete profile</button><p id="coach-google-notes-status" class="field-help" role="status"></p>
        </form>
      </section>
      <section id="coach-progress-notes" hidden><h3>Private coach notes</h3><div id="coach-progress-note-list"></div></section>
      <section id="coach-imported-progress-notes" hidden><h3>Notes on athlete profile</h3><div id="coach-imported-progress-list"></div></section></details>
    <details class="profile-disclosure coach-family-details"><summary>Family access, notes, and invoices</summary><section id="coach-family-records" hidden>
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

const howToMarkup = exercise => `<details class="exercise-how-to"><summary>Step-by-step instructions</summary><ol>${stepsForExercise(exercise).map(step=>`<li>${escape(step)}</li>`).join('')}</ol></details>`;
function compactNoteMarkup(value, label = 'Read note') {
  const text=String(value||'').trim();
  if(!text)return '';
  const firstLine=(text.split(/\r?\n/).find(line=>line.trim())||text).trim().replace(/\s+/g,' ');
  const preview=firstLine.length>96?firstLine.slice(0,93).trimEnd()+'…':firstLine;
  return `<details class="compact-note"><summary><span>${escape(preview)}</span><small>${escape(label)}</small></summary><p>${escape(text)}</p></details>`;
}
const exerciseRows = (items) => `<ul class="list exercise-row-list">${items.map((item,index) =>
  (item.section && item.section !== items[index-1]?.section ? `<li class="timed-section"><strong>${escape(item.section)}</strong></li>` : '') +

  `<li class="exercise-row"><div><strong>${escape(item.name)}</strong><small>${item.minutes ? escape(item.minutes) + ' min · ' : ''}${escape(item.sets)} sets · ${escape(item.reps)} · ${escape(item.rest)} s rest</small>
  ${item.cue ? `<small>${escape(item.cue)}</small>` : ''}${item.progressionNote ? `<small>${escape(item.progressionNote)}</small>` : ''}${howToMarkup(item)}</div></li>`
).join('')}</ul>`;
function compactWorkoutMarkup(title, meta, exercises, className='compact-workout') {
  const items=Array.isArray(exercises)?exercises:[];
  return `<details class="${className}"><summary><strong>${escape(title)}</strong><small>${escape(meta)} · ${items.length} movement${items.length===1?'':'s'} · Open workout</small></summary>${exerciseRows(items)}</details>`;
}
const planRows = (items, allowTimer = false) => items.map((item, index) => {
  const exercises=Array.isArray(item.exercises)?item.exercises:[];
  return `<details class="assigned-workout" name="assigned-sessions"><summary><span><strong>${escape(item.scheduled_on)} · ${escape(item.title)}</strong>
    <small>${exercises.length} movement${exercises.length===1?'':'s'} · Open workout</small></span></summary>
    <div class="assigned-workout-content">${exerciseRows(exercises)}
    ${allowTimer && Array.isArray(item.exercises) && item.exercises.length ? `<button type="button" data-open-assigned="${index}">Open fullscreen workout</button>` : ''}
    ${allowTimer && exercises.some(ex=>ex.minutes) ? `<button class="secondary" type="button" data-load-assigned="${index}">Load session timer</button>` : ''}</div></details>`;
}).join('');
const programRequestTypes = {
  workout:'Workout request',
  offseason:'Off-season program · 4–8 weeks',
  inseason:'In-season program',
  injury_prevention:'Injury-prevention focus',
  sport_specific:'Sport-specific program',
};
function trainingProgramCards() {
  return `<section class="training-program-preview" aria-label="Program options coming soon">
    <div class="eyebrow">PROGRAM PATHWAYS · COMING SOON</div>
    <div class="training-program-grid">${[
      ['4–8 week off-season','Build a progressive foundation between seasons.'],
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
    ['Flutter kicks · 15 seconds','Keep the range small and controlled; stop if the back lifts.'],
    ['Russian twists · 12 total','Rotate through the trunk with feet supported; keep the movement smooth.'],
    ['Hollow body hold · 15 seconds','Brace gently and hold only the lever length you can control.'],
    ['Candlesticks · 5 controlled reps','Roll up and lower slowly only through a pain-free, coach-approved range.'],
  ];
  return `<details class="panel core-gauntlet"><summary><span><span class="eyebrow">COACH-LED READINESS CHECK</span><strong>The Core Gauntlet</strong></span><span class="disclosure-hint">Open / close</span></summary>
    <div class="core-gauntlet-content"><p>Six controlled movements in sequence, with no planned break between movements. The coach chooses a suitable dose and variation, and observes breathing, trunk control and comfort throughout.</p>
    <ol>${movements.map(([name,cue])=>`<li><strong>${escape(name)}</strong><span>${escape(cue)}</span></li>`).join('')}</ol>
    <p class="field-help">Use this as one coaching checkpoint before progressing toward heavier or more complex training. It is not a medical test and cannot assess growth plates or certify readiness on its own. Progression still depends on individual development, sound movement, supervision and recovery.</p></div></details>`;
}
function trainingRequestPanel(readOnlyPreview=false) {
  const canRequest=Boolean(user&&!isCoach()&&profiles.length);
  const athleteField=canRequest&&profiles.length>1
    ? `<label>Athlete<select name="athlete_id" required>${profiles.map((item,index)=>`<option value="${escape(item.id)}" ${index===0?'selected':''}>${escape(item.display_name)}</option>`).join('')}</select></label>`
    : canRequest ? `<input type="hidden" name="athlete_id" value="${escape(profiles[0].id)}">` : '';
  return `<details class="panel program-request-panel training-request-disclosure"><summary><span><span class="eyebrow">COACH-LED TRAINING</span><strong>Request a workout or program</strong></span><span class="disclosure-hint">Open request</span></summary>
    <div class="training-request-content"><p>Send a request to your GRIT coach. Your coach will build and assign training that fits your season, goals and current workload.</p>
    ${canRequest?`<details class="training-request-compose"><summary>Send a new request</summary><form id="training-request-form" class="program-fields">
      ${athleteField}
      <label>What would you like to request?<select name="request_type" required>${Object.entries(programRequestTypes).map(([key,label])=>`<option value="${key}">${escape(label)}</option>`).join('')}</select></label>
      <label>What should your coach know?<textarea name="request_notes" maxlength="1000" placeholder="Share your goal, sport or timing. Avoid detailed medical information; tell your coach directly about pain or an injury."></textarea></label>
      <button type="submit">Send request to my coach</button><p id="training-request-status" class="field-help" role="status">Your coach will review this request.</p>
    </form></details><details class="training-request-history-disclosure"><summary>Previous requests</summary><div id="training-request-history" class="training-request-history" aria-live="polite"></div></details>`
    : readOnlyPreview ? `<details class="training-request-compose"><summary>Send a new request</summary><div class="program-fields preview-disabled-fields" aria-label="Training request form preview">
      <label>What would you like to request?<select disabled>${Object.entries(programRequestTypes).map(([key,label],index)=>`<option value="${key}" ${index===0?'selected':''}>${escape(label)}</option>`).join('')}</select></label>
      <label>What should your coach know?<textarea disabled placeholder="Share your goal, sport or timing."></textarea></label>
      <button type="button" disabled>Send request to my coach</button><p class="field-help">Athletes and families can submit this request after they sign in.</p></div></details>`
    : `<div class="request-signin-note">${user?'Your athlete profile is not linked yet. Ask your coach to set up access.':'Sign in with your athlete or family link to send a request.'}</div>`}
    </div></details>`;
}
function athleteTraining(readOnlyPreview=false) {
  const goalHref = goal => `${readOnlyPreview?'#athlete-preview/potential/':'#potential/'}${goal}`;
  return `<section class="training-framework training-framework-hero" aria-label="The GRIT training framework"><div class="eyebrow">THE GRIT FRAMEWORK</div>
      <h2>A framework for reaching your highest potential.</h2>
      <h3 class="training-framework-definition-title">What GRIT training is</h3>
      <p>Your development as an athlete in the sport you play comes only in a small part from lessons or training. Ninety percent comes from the discipline you create and practice on your own.</p>
      <p class="training-framework-hunger">The paradox of larger cities compared with smaller communities is that larger cities don’t have better athletes per capita. They have more athletes with hunger because they’re exposed to one another. It’s not about your talent. It’s about how hungry you are. Period. Just so we’re on the same page, Midland is quite small.</p>
    </section>
    <section class="training-goal-quicklinks" aria-labelledby="training-goals-heading"><div><div class="eyebrow">START WITH A GOAL</div><h2 id="training-goals-heading">What do you want to work on?</h2><p>Choose a goal to see a few research-informed exercise ideas and what they train.</p></div>
      <div class="training-goal-prompts">${athleteGoalPrompts.map(([goal,label])=>`<a href="${goalHref(goal)}">${label}<span aria-hidden="true">→</span></a>`).join('')}</div>
    </section>
    <section class="feature-heading athlete-training-heading"><div class="eyebrow">YOUR TRAINING</div>
    ${heading('Request training','Your coach creates and assigns every workout and program.')}</section>
    ${trainingRequestPanel(readOnlyPreview)}
    ${coreGauntletMarkup()}${trainingProgramCards()}`;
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
    if(!user||isCoach())throw new Error('Sign in with your athlete or family link to request training.');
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
  return `<section class="training-framework training-framework-hero" aria-label="The GRIT training framework"><div class="eyebrow">THE GRIT FRAMEWORK</div>
    <h2>A framework for reaching your highest potential.</h2>
    <p>Build discipline through consistent effort. Pursue your highest level in your sport. Be a respectful, encouraging presence in your family and community.</p>
  </section>
  <section class="feature-heading"><div class="eyebrow">GRIT PERFORMANCE</div>
    ${heading('GRIT Training', 'One athlete. One focus. One clear session plan.')}</section>
  ${lastSavedPlan ? `<section class="panel plan-save-confirmation"><div class="eyebrow">SAVED TO ATHLETE TRAINING</div><h2>${lastSavedPlan.count} workout${lastSavedPlan.count===1?'':'s'} saved for ${escape(lastSavedPlan.name)}.</h2><a class="button secondary" href="#roster">Open athlete profile →</a></section>` : ''}
  <section class="training-studio-hero"><div><div class="eyebrow">COACH WORKOUT STUDIO</div><h2>Build today’s session around one clear focus.</h2><p>Choose the athlete and weekly focus, then dictate or type the details. Follow the movement flow without a session clock, finish with one simple GRIT game, then assign it to the athlete and gym display.</p></div><span class="training-studio-mark">THE<br>GRIT<span>.</span></span></section>
  <details class="training-more-tools"><summary><span><span class="eyebrow">OPTIONAL TOOLS</span><strong>Saved programs and exercise vault</strong></span><span>Open</span></summary><div class="training-more-actions">
    <button type="button" class="training-path" data-training-path="custom"><strong>Build from exercise vault</strong><small>Choose movements manually.</small></button>
    <button type="button" class="training-path" data-training-path="templates"><strong>Use a saved program template</strong><small>Load an existing 4–8 week block.</small></button>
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
  <section class="coach-builder-shell" id="custom-builder" hidden><header class="coach-builder-heading"><div><div class="eyebrow">COACH WORKOUT STUDIO</div><h2>Build the session</h2><p>Pick five clear pieces, then review the workout as one plan.</p></div><span class="coach-builder-mark" aria-hidden="true">THE<br>GRIT<span>.</span></span></header>
    <form id="custom-workout-form" class="coach-builder-form"><div class="coach-builder-settings">
      <label>Athlete<select name="athlete" required>${athletes()}</select></label>
      <label>Workout date<input name="scheduled_on" type="date" value="${today()}" required></label>
      <label>Workout title<input name="title" maxlength="120" value="Custom GRIT workout" required></label>
    </div>
      <div class="builder-movement-grid">
        ${customBuilderSlot('stretch','Stretch & prep','Mobility first',item=>item.vaultCategory==='Dynamic Stretch')}
        ${customBuilderSlot('core','Core','Brace and transfer force',item=>item.vaultCategory==='Core'||item.category==='Core and stability')}
        ${customBuilderSlot('main_lift','Focus · Main lift','Build the priority',item=>['Main Lift','Single-leg strength','Upper-body strength','Rotational power','Sport-specific athleticism'].includes(item.vaultCategory||item.category))}
        ${customBuilderSlot('agility','Agility','Brake, plant and redirect',item=>item.vaultCategory==='Agility'&&item.dose!=='speed')}
        ${customBuilderSlot('speed','Speed','First step and acceleration',item=>item.category==='Speed and agility'&&item.dose==='speed')}
      </div>
      <div class="coach-builder-footer"><p>Each pick is adjustable in the workout review.</p><div class="actions"><button type="submit">Review my session <span>→</span></button><a class="button secondary" href="#library">Browse exercise vault</a></div></div>
    </form></section>
  </details>
  <details class="training-generator-disclosure" id="generator-disclosure" open><summary><strong>Build today’s athlete workout</strong><span>Workout builder</span></summary>
  <section class="panel build-panel"><div class="build-panel-heading"><div><div class="eyebrow">SESSION DESIGN</div><h2>Shape the workout flow</h2></div><span class="build-step">01 / BUILD</span></div>
  ${isCoach() ? `<form id="voice-note-form" class="brief-panel" hidden>
    <h3>Add a GRIT progress note</h3><label>Athlete<select name="athlete" required>${athletes()}</select></label>
    <label>Note<textarea name="note" required maxlength="4000"></textarea></label>
    <button type="button" class="secondary" id="dictate-coach-note">Dictate note</button>
    <div class="actions"><button name="visibility" value="private">Save private coach note</button>
    <button name="visibility" value="athlete_progress" class="secondary">Save to athlete notes</button>
    <button name="visibility" value="family" class="secondary">Publish family update</button><button class="secondary" id="cancel-voice-note" type="button">Cancel</button></div>
  </form><form id="voice-invoice-form" class="brief-panel" hidden>
    <h3>Review invoice draft</h3><label>Athlete<select name="athlete" required>${athletes()}</select></label>
    ${invoiceFields()}<button>Save invoice draft</button></form>` : ''}
  <form id="plan-form">
    <input type="hidden" name="intensity" value="moderate">
    <div class="brief-entry"><label class="brief-mode-label">How would you like to start?<select id="brief-mode"><option value="">Choose Dictate or Type</option><option value="dictate">Dictate</option><option value="type">Type</option></select></label><div id="brief-input-area" hidden><div class="brief-label"><div><div class="eyebrow">WORKOUT BRIEF</div><p id="brief-athlete-status" class="field-help" hidden></p></div><button id="dictate-brief" type="button" class="secondary mic-button" aria-label="Dictate workout brief" title="Dictate workout brief"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8"/></svg><span>Dictate</span></button></div>
    <label class="sr-only" for="workout-brief">Describe your workout</label><textarea id="workout-brief" maxlength="1000" placeholder="Example: Regan’s focus is hamstrings. Keep the hinge controlled, include core and movement prep, and finish with a simple bridge challenge. Any recovery notes…"></textarea>
    <div class="brief-actions"><button id="generate-brief" type="button">Generate from brief</button><button id="view-workout-draft" type="button" class="secondary" ${preview.length ? '' : 'hidden'}>View draft</button></div>
    </div></div>
    <div class="build-questions">
      <label>Training focus<select name="focus" aria-label="Training focus">${Object.entries(workoutFocus).map(([key,label]) =>
          `<option value="${key}" ${key === 'strength' ? 'selected' : ''}>${escape(label)}</option>`).join('')}</select></label>
      <label>Weekly muscle focus<select name="focus_group" id="workout-focus-group" required><option value="" selected>Choose this week’s focus</option><option value="hamstrings">Hamstrings</option><option value="glutes">Glutes</option><option value="quads">Quadriceps</option><option value="core">Core</option><option value="upper_back">Upper back</option><option value="shoulders">Shoulders and cuff</option><option value="full_body">Full body</option></select></label>
      <fieldset class="injury-question"><legend>Any injuries to consider?</legend>
        <label class="sr-only" for="injury-notes">Injuries to consider</label><textarea id="injury-notes" name="injuryNotes" maxlength="500" rows="2" placeholder="Optional — anything to work around?"></textarea>
      </fieldset>
    </div>
    <details class="session-focus-map"><summary>Optional session focus map</summary><p>Choose specific movements for today, or leave any field on auto-select. The top training focus guides the full workout.</p><div class="program-fields">
      ${sessionMapOptions('map_stretch','Stretch and prep',item=>item.vaultCategory==='Dynamic Stretch')}
      ${sessionMapOptions('map_core','Core focus',item=>item.vaultCategory==='Core'||item.category==='Core and stability')}
      ${sessionMapOptions('map_main','GRIT main lift / monthly sport movement',item=>['Main Lift','Single-leg strength','Upper-body strength','Rotational power','Sport-specific athleticism'].includes(item.vaultCategory||item.category))}
      ${sessionMapOptions('map_speed','Speed, acceleration and change of direction',item=>item.vaultCategory==='Agility'||item.category==='Speed and agility')}
    </div></details>

    <section class="program-athlete-visual" aria-label="Selected athlete">
      <div class="program-athlete-photo"><img id="program-athlete-photo" alt="" hidden><span id="program-athlete-photo-placeholder">GRIT</span></div>
      <div><div class="eyebrow">PROGRAMMING FOR</div><h3 id="program-athlete-name">Select an athlete</h3><p id="program-athlete-meta">Sport, position and athlete profile</p></div>
    </section>
    <div class="program-fields core-program-fields">
    <label>Athlete<select id="plan-athlete" name="athlete">${athletes()}</select></label>
    <label>Session date<input name="start" type="date" required value="${today()}"></label>
    <input type="hidden" name="time" value=""><input type="hidden" name="minutes" value="25"><input type="hidden" name="frequency" value="1">
    <p id="training-goal" class="training-goal"></p>
    </div><details class="program-settings"><summary>Optional athlete and equipment settings</summary><div class="program-fields">
      <label class="visibility-check"><input name="backFriendly" type="checkbox"> Back-friendly options</label>
      <label>Sport<select name="sport"><option>Diamond sports</option><option>Softball</option><option>Baseball</option><option>Football</option><option>Track</option><option>Multi-sport</option></select></label>
      <label>Position or event<input name="position" maxlength="80" placeholder="Catcher, outfield, 100 m"></label>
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
    <div class="build-submit-actions"><button name="mode" value="single">Create today’s workout <span>→</span></button></div>
    <details class="program-block-options"><summary>Need a longer block? Build one session per week.</summary><div class="program-fields"><label>Plan length<select name="weeks">${[4,5,6,7,8].map(n => `<option value="${n}" ${n===4?'selected':''}>${n} weeks</option>`).join('')}</select></label><label>Program title<input name="program_title" maxlength="90" value="GRIT Performance Block"></label><label>Program pathway<select name="phase"><option value="offseason">Off-season</option><option value="inseason">In-season</option><option value="injury_prevention">Injury prevention</option><option value="sport_specific">Sport-specific</option></select></label><button class="secondary" name="mode" value="block">Create weekly block</button></div></details>
  </form></section></details>
  <section class="panel workout-review" id="workout-review"><div class="row"><div><div class="eyebrow">NEXT STEP</div><h2>Review and assign</h2></div><div class="actions"><button id="print-plan" class="secondary" ${preview.length ? '' : 'disabled'}>Print / export PDF</button><button id="save-program-template" class="secondary" disabled>Save reusable template</button><button id="publish-plan" ${isCoach() && preview.length && planOwner ? '' : 'disabled'}>Assign to athlete</button></div></div>
  <section class="program-athlete-visual review-athlete-visual" aria-label="Program athlete"><div class="program-athlete-photo"><img id="review-athlete-photo" alt="" hidden><span id="review-athlete-photo-placeholder">GRIT</span></div><div><div class="eyebrow">PROGRAM FOR</div><h3 id="review-athlete-name">Select an athlete</h3><p id="review-athlete-meta">Sport · phase · program length</p></div></section>
  <p id="plan-for">${planOwner ? 'Assign to ' + escape(coached().find(a => a.id === planOwner)?.display_name || '') : 'Generate a workout to review it here.'}</p>
  <section id="injury-review-gate" class="injury-review-gate" hidden><div class="eyebrow">COACH REVIEW</div><p id="injury-review-text"></p><label class="visibility-check"><input id="confirm-injury-review" type="checkbox"> I reviewed this draft against the athlete’s restrictions.</label><small>The note stays on this device and is not shared with the athlete or family.</small></section>
  <div id="plan-preview">${preview.length ? editablePlan() : '<p class="empty-preview">Your workout draft will appear here.</p>'}</div></section>`;
}
const workoutPicker = [...coachExercises,...addedCore];
function customBuilderSlot(name,title,caption,accept){
  const items=[...new Map(workoutPicker.filter(accept).map(item=>[item.name,item])).values()].sort((a,b)=>a.name.localeCompare(b.name));
  return `<label class="builder-movement-card" data-builder-card="${escape(name)}"><span class="builder-card-heading"><span class="builder-step">${escape(title)}</span><small>${escape(caption)}</small></span>
    <select name="${escape(name)}" data-builder-slot="${escape(name)}" required><option value="">Choose from exercise vault</option>${items.map(item=>`<option value="${escape(item.name)}">${escape(item.name)}</option>`).join('')}</select>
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
    ${item.exercises.some(ex => ex.minutes) ? `<button type="button" data-load-session="${index}">Open session timer</button>` : ''}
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
      <section class="panel session-opening"><div class="eyebrow">BEFORE WE TRAIN · ARRIVE WITH INTENTION</div><h2>Start with gratitude and pride.</h2>
        <div id="session-workout-outline" class="session-workout-outline"><p>Select an athlete to load the exact assigned workout.</p></div>
        <form id="session-open-form"><label>What are you grateful for?<textarea name="grateful_for" maxlength="500" placeholder="One thing you’re grateful for today"></textarea></label>
          <label>What are you proud of?<textarea name="proud_of" maxlength="500" placeholder="A choice, effort or moment you’re proud of"></textarea></label>
          <label>What are you looking forward to?<textarea name="looking_forward" maxlength="500" placeholder="Something you’re looking forward to today or this week"></textarea></label>
          <fieldset class="session-wellbeing"><legend>Quick check-in · optional</legend><p>Answer honestly. Anything other than “Yes” is a cue for your coach to check in privately with you. You can skip this and still begin the session.</p>
            ${[['safe_status','Are you safe?'],['supported_status','Are you supported?'],['believed_status','Are you believed in?'],['loved_status','Are you loved?']].map(([key,label])=>`<label>${label}<select name="${key}"><option value="">Choose an answer</option><option value="yes">Yes</option><option value="not_sure">Not sure</option><option value="need_support">I’d like to talk</option></select></label>`).join('')}
          </fieldset>
          <p class="field-help" id="session-safety-followup" role="status"></p>
          <p class="field-help" id="session-open-status" role="status">Choose an athlete and review the exact workout. The check-in is encouraged, but optional.</p></form>
      </section>
      <section class="panel session-wrapup" id="session-wrapup" hidden><div class="eyebrow">AFTER WE TRAIN · CLOSE WITH INTENTION</div><h2>Be Bold. Leave with something.</h2>
        <form id="session-close-form" class="session-close-form">
          <label>What movement represents you and brings your energy up? <span class="eyebrow">BE BOLD</span><select name="be_bold_movement" required><option value="">Choose a movement</option>${workoutPicker.map(ex=>`<option value="${escape(ex.name)}">${escape(ex.name)}</option>`).join('')}</select></label>
          <label>What did you learn?<textarea name="learned" maxlength="1200" required></textarea></label>
          <label>What understanding are you leaving with, and how are you better because of it?<textarea name="takeaway" maxlength="1200" required></textarea></label>
          <div class="session-self-assessment"><div class="eyebrow">QUICK SELF-ASSESSMENT</div><h3>How did you show up today?</h3><p>Rate your whole session from 1 to 5. You can say your ratings while the microphone is listening.</p>
            <div class="session-rating-grid">${[['self_effort','Effort'],['self_resilience','Resilience'],['self_willingness','Willingness']].map(([key,label])=>`<label>${label}<select name="${key}"><option value="">Rate 1–5 (optional)</option>${[1,2,3,4,5].map(value=>`<option value="${value}">${value}</option>`).join('')}</select></label>`).join('')}</div>
          </div>
          <label>Coach feedback for the athlete<textarea name="coach_feedback" maxlength="800" required placeholder="One specific strength you saw, or their next step"></textarea></label>
          <div class="homework-builder-heading"><div class="eyebrow">ONE MOVEMENT · THREE WAYS</div><h3>Set next week’s homework</h3><p>Pick one movement, then set three coach-approved effort levels. The athlete chooses the level that fits their week.</p></div>
          <label>Homework movement<select name="homework_movement" required><option value="">Choose one movement</option>${workoutPicker.map(ex=>`<option value="${escape(ex.name)}">${escape(ex.name)}</option>`).join('')}</select></label>
          <div class="homework-tier-grid">
            <fieldset class="homework-tier"><legend>Have fun</legend><label>Sets<input name="fun_sets" type="number" min="1" max="5" value="1" required></label><label>Reps or time<input name="fun_reps" maxlength="40" value="5 quality reps" required></label></fieldset>
            <fieldset class="homework-tier"><legend>Get better</legend><label>Sets<input name="better_sets" type="number" min="1" max="5" value="2" required></label><label>Reps or time<input name="better_reps" maxlength="40" value="6 quality reps" required></label></fieldset>
            <fieldset class="homework-tier"><legend>Be gritty</legend><label>Sets<input name="gritty_sets" type="number" min="1" max="5" value="3" required></label><label>Reps or time<input name="gritty_reps" maxlength="40" value="8 quality reps" required></label></fieldset>
          </div>
          <label>Which homework level are you choosing?<select name="homework_choice" required><option value="">Choose a level</option><option>Have fun</option><option>Get better</option><option>Be gritty</option></select></label>
          <label class="homework-agreement"><input name="homework_agreed" type="checkbox" required><span>I understand my homework and agree to the level I chose.</span></label>
          <fieldset class="session-photo-capture"><legend>Mark the next step</legend><p>Optional celebration photo · ask the athlete first.</p>
            <label class="button secondary session-camera-button" for="session-homework-photo">Take a homework photo</label>
            <input id="session-homework-photo" name="homework_photo" class="sr-only" type="file" accept="image/*" capture="environment">
            <label class="homework-agreement photo-consent"><input name="homework_photo_consent" type="checkbox"><span>The athlete agrees to take and save this photo.</span></label>
            <img id="session-homework-photo-preview" class="session-photo-preview" alt="Homework celebration photo preview" hidden>
          </fieldset>
          <label>Complete by<input name="homework_due_on" type="date" value="${today(7)}" required></label>
          <div class="actions"><button type="submit">Save session closeout and homework</button><button type="button" id="cancel-session-wrapup" class="secondary">Keep session open</button></div>
          <p id="session-close-status" class="field-help" role="status"></p>
        </form>
      </section>
    </section>` : ''}
    <section class="panel session-countdown">
    <div class="row"><h2>Session timer</h2><label>Session length<select id="session-length">
    <option value="25" ${sessionMinutes === 25 ? 'selected' : ''}>25 minutes</option>
    <option value="30" ${sessionMinutes === 30 ? 'selected' : ''}>30 minutes</option></select></label></div>
    <div class="clock" id="session-clock" aria-label="Session time remaining"></div>
    <p id="session-stage" aria-live="polite"></p><ul id="session-segments" class="list"></ul>
    <div class="actions"><button id="session-start">Start session</button><button id="session-finish" class="secondary" ${isCoach()?'':'hidden'}>Wrap up session</button>
    <button id="session-pause" class="secondary">Pause session</button><button id="session-reset" class="secondary">Reset session</button></div>
    </section><div class="grid">
  <section class="panel"><h2>Work / rest timer</h2><label>Phase<select id="phase"><option value="rest">Rest</option><option value="work">Work</option></select></label>
    <label>Duration in seconds<input id="duration" type="number" min="1" max="600" step="1" value="${timer.seconds || 45}"></label>
    <div id="clock" class="clock" aria-label="Time remaining">00:45</div>
    <div class="actions"><button id="start">Start</button><button id="pause" class="secondary">Pause</button><button id="reset" class="secondary">Reset</button></div>
    <label>TV feedback<select id="feedback"><option value="none">None</option><option value="effort">Purposeful effort</option>
    <option value="focus">Reset and refocus</option><option value="resilience">Keep going</option></select></label>
    <p id="pair-status" role="status"></p><div class="actions">${isCoach() ? '<button id="pair" class="secondary">Pair a TV</button>' : ''}
    <a id="tv-link" class="button secondary" href="#display" target="_blank" rel="noopener">Open display ↗</a>
    <button id="unpair" class="secondary" hidden>End pairing</button></div>
  </section>
  <section class="panel"><h2>Log a session</h2>
    <form id="score-form"><label>Athlete<select id="score-athlete" name="athlete" required>${athletes()}</select></label>
    ${isCoach() ? `<div class="voice-score-control"><div><strong>Live voice scoring</strong><small>Voice cues update the selected athlete’s score; save the session to keep them.</small></div>
      <button id="voice-score-toggle" class="secondary" type="button" aria-pressed="false">Start listening</button></div>
      <p id="voice-score-status" class="field-help" role="status">Microphone is off. Start it only when you’re ready.</p>
      <p class="field-help">On iPhone, iOS may lower or pause music playing from this same phone while the microphone listens. The app cannot override iOS audio focus; for uninterrupted music, play it from a separate device or the TV.</p>
      <p class="field-help">While listening: encouragement like “good job” or “let’s go” earns +1 Willingness; self-defeating phrases like “I can’t,” “I won’t,” or “this sucks” deduct 5 Resilience; “resilient,” “gritty,” or “grit” earns +5 Resilience. Pain, injury, safety concerns and requests for a break are exempt. Effort is judged against the athlete’s capacity that day; low energy alone is not a deduction. During closeout, say “Effort four, Resilience five, Willingness four,” choose a homework tier aloud, then say “I understand my homework and agree.” Any detected speaker affects the selected athlete; speech recognition can mishear, so review each answer. GRIT saves scores, not audio.</p>` : ''}
    <output id="session-score-moment" class="score-moment" aria-live="polite">The next choice can change the moment.</output><div id="grit-scores"></div>
    <div class="actions"><button class="secondary" id="dock-resilience" type="button">Deduct resilience</button></div>
    <p class="field-help">Coach adjustment after encouragement. Pain, safety concerns and needed breaks are never a reason to deduct.</p>
    <details><summary>Scoring scale</summary><div class="program-fields">
      <label>Category maximum<input id="scale-max" type="number" min="1" max="1000" value="${scoreScale.max}"></label>
      <label>Starting score<input id="scale-start" type="number" min="0" max="1000" value="${scoreScale.start}"></label>
      <label>Adjustment step<input id="scale-step" type="number" min="1" max="1000" value="${scoreScale.step}"></label>
    </div><button type="button" id="scale-apply" class="secondary">Apply and reset scores</button></details>
    <label>Private coach notes<textarea id="notes" name="notes" maxlength="4000"></textarea></label>
    <div class="actions"><button ${coached().length ? '' : 'disabled'}>Save session</button><button type="button" id="dictate" class="secondary">Dictate</button></div>
    </form>
    <p>${coached().length ? 'Choose an athlete to see their scheduled training and recent scores.' : prompt()}</p>
  </section></div>
  <div class="grid"><section class="panel"><h2>Training schedule</h2><div id="session-progress-link"></div><div id="session-plans"></div></section>
  <section class="panel"><h2>Recent sessions</h2><div id="session-logs"></div></section></div>`;
}

function library(readOnlyPreview=false) {
  return heading('Exercise vault', 'Browse ' + exercises.length + ' exercises, including your GRIT coaching vault.') + `
    <details class="vault-sessions"><summary><span class="vault-grit-mark">GRIT<span>.</span></span><span class="vault-session-summary"><strong>1-hour plyometric + speed sessions</strong><small>Three plans · acceleration · change of direction</small></span><span class="vault-open-label">Open sessions</span></summary>
      <div class="vault-session-content"><div class="eyebrow">GRIT PERFORMANCE SESSIONS</div><p class="vault-session-intro">General session templates. Adjust volume to training age, readiness, surface and movement quality.</p>
        <div class="vault-session-grid">${speedSessions.map((session,index)=>`<details class="vault-session-card"><summary><span class="eyebrow">SESSION 0${index+1} · 60 MIN</span><strong>${escape(session.title)}</strong><small>${escape(session.focus)}</small></summary>
          <ol>${session.phases.map(([time,title,description])=>`<li><time>${escape(time)}</time><div><strong>${escape(title)}</strong><p>${escape(description)}</p></div></li>`).join('')}</ol>
        </details>`).join('')}</div>
        <details class="cod-guide"><summary>Change-of-direction drill guide</summary><ul>${changeOfDirectionGuide.map(([title,description])=>`<li><strong>${escape(title)}</strong><p>${escape(description)}</p></li>`).join('')}</ul></details>
        <p class="field-help vault-safety-note">Use qualified supervision and a clear training area. Rest between explosive efforts. Stop or regress when speed, landing control or comfort changes.</p>
      </div>
    </details>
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
    <a href="${readOnlyPreview?'#athlete-preview/training':'#program'}">${isCoach()?(readOnlyPreview?'View athlete training →':'Open coach workout studio →'):'Request a workout or program →'}</a>
  </section>
  <section class="panel movement-panel" aria-label="Sport anatomy">
    <div class="movement-panel-heading"><div><div class="eyebrow">EXPLORE BY SPORT</div><h2>Choose a sport and focus</h2></div></div>
    <div class="movement-selectors">
      <label>Sport<select id="anatomy-sport">${Object.entries(sportAnatomy).map(([id, sport]) =>
        `<option value="${id}">${escape(sport.title)}</option>`).join('')}</select></label>
      <label>Movement<select id="anatomy-movement"></select></label>
    </div>
    <div class="anatomy-layout">
      <section class="athlete-explorer" aria-label="Muscle regions">
        <div class="row"><h3>Sport-specific athlete</h3><div class="actions">
          <button class="secondary" id="anatomy-stance" type="button" aria-pressed="true">Action view</button>
          <button class="secondary" id="anatomy-front" type="button" aria-pressed="false">Front map</button>
          <button class="secondary" id="anatomy-back" type="button" aria-pressed="false">Back</button>
        </div></div>
        <div id="athlete-map" class="athlete-map"></div>
      </section>
      <section class="anatomy-detail" id="muscle-info" aria-live="polite"></section>
    </div>
    <div id="movement-detail"></div>
  </section>
  <section class="muscle-browser"><div class="row"><h2>Explore by muscle</h2></div>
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
    ${birthdayBanner(profiles.find(profile=>profile.id===birthdayAthleteId))}
    ${familyHomeScreenPrompt()}
    ${familyNotificationsMarkup()}
    <section class="panel">${profiles.length ? `<label>Athlete<select id="portal-athlete">${athletes(profiles)}</select></label>` :
    `<p>${user ? 'There are no athlete profiles linked to this account.' : 'Open the private access link from your coach to set or enter your PIN.'}</p>`}
    ${!user||accessRoute?'<div id="family-pin-access"></div>':''}</section>

    <section id="portal-next" class="panel next-session" hidden></section>
    <section class="panel athlete-progress-notes"><div class="eyebrow">GRIT NOTES</div><h2>Progress notes from your coach</h2><div id="portal-athlete-progress-notes">Loading your notes…</div></section>
    <section id="portal-homework" class="panel homework-card" hidden></section>
    ${isFamily()?`<section id="portal-grit-cards" class="panel family-grit-cards"><div class="eyebrow">GRIT CARDS</div><h2>Encouragement for your athlete</h2><div id="portal-grit-card-list">Loading shared cards…</div></section>`:''}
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
  return `<section class="tv-display">
    <header class="tv-branding"><div class="tv-brand-mark">GRIT<span>.</span></div><div class="tv-live-tag"><i></i> LIVE GRIT SESSION</div></header>
    <div class="tv-live-grid">
      <section class="tv-athlete"><div class="tv-photo-wrap"><img id="display-photo" alt="" hidden><span id="display-photo-placeholder">GRIT</span></div>
        <div class="eyebrow">ON THE FLOOR</div><h2 id="display-athlete">GRIT Athlete</h2><p id="display-context">Ready for today’s work.</p>
        <div class="tv-phase" id="display-phase">Waiting for timer</div><div class="clock" id="clock">—</div></section>
      <section class="tv-workout"><div class="eyebrow">TODAY’S WORK</div><h3 id="display-session-title">Select an athlete on the Session Floor</h3>
        <ol id="display-workout" class="tv-workout-list"><li>Assigned workout will appear here.</li></ol></section>
      <section class="tv-scores"><div class="eyebrow">GRIT IN ACTION</div><div class="tv-total"><span>SESSION SCORE</span><strong id="display-score-total">—</strong></div>
        <div class="tv-score-row"><span>Effort</span><meter id="display-score-effort" min="0" max="100" value="0"></meter><b id="display-value-effort">—</b></div>
        <div class="tv-score-row"><span>Willingness</span><meter id="display-score-attitude" min="0" max="100" value="0"></meter><b id="display-value-attitude">—</b></div>
        <div class="tv-score-row"><span>Resilience</span><meter id="display-score-resilience" min="0" max="100" value="0"></meter><b id="display-value-resilience">—</b></div>
        <aside class="tv-next"><div class="eyebrow">UP NEXT</div><p id="display-next">Next session will appear here</p></aside></section>
    </div>
    <section class="tv-prompt-card" aria-live="polite"><div class="eyebrow" id="display-prompt-state">READY FOR GRIT</div><ol id="display-prompts"><li>Opening questions will appear when the coach selects an athlete.</li></ol><div id="display-homework"></div></section>
    <footer class="tv-encouragement"><p id="display-encouragement">BETTER THAN YESTERDAY.</p><h2 id="display-feedback"></h2><p id="display-score-moment" class="tv-score-moment"></p><p id="display-status">Waiting for coach connection</p></footer>
    <div class="tv-controls"><button id="fullscreen" class="secondary">Full screen</button><a class="button secondary" href="#home">Return to GRIT</a></div>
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
  const result = account ? await get(db.from('grit_athletes').select('id,display_name,sport,position,grit_motto,goals,strengths,development_focus,photo_path,coach_id').order('display_name').limit(1000)) : [];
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
  delete document.body.dataset.athleteBackdrop;
}
async function applyAthleteLoginBackdrop(profile) {
  clearAthleteLoginBackdrop();
  if (isCoach() || !user || !profile?.photo_path || !profiles.some(item=>item.id===profile.id)) return;
  const athleteId=profile.id, accountId=user.id;
  document.body.dataset.athleteBackdrop=athleteId;
  try {
    const {signedUrl}=await get(db.storage.from('grit-athlete-photos').createSignedUrl(profile.photo_path,3600));
    if (user?.id!==accountId || document.body.dataset.page!=='portal' || document.body.dataset.athleteBackdrop!==athleteId) return;
    document.body.style.setProperty('--athlete-login-art',`url("${signedUrl}")`);
    document.body.classList.add('athlete-login-backdrop');
  } catch { /* The portal remains readable if this profile has no available photo. */ }
}
function readSchedule(id) {
  return get(db.from('grit_training').select('scheduled_on,title,exercises').eq('athlete_id', id)
    .order('scheduled_on').limit(200));
}
const scoreColumns = 'id,logged_at,scale_max,effort,attitude,resilience';
const totalOf = record => dimensionNames.reduce((total, name) => total + record[name], 0);
function scoreHistory(records, notes = []) {
  const rows = records.map((item, index) => {
    const previous = records[index + 1];
    const delta = previous?.scale_max === item.scale_max ? totalOf(item) - totalOf(previous) : null;
    const change = delta == null ? '' : ' · ' + (delta > 0 ? '+' : '') + delta + ' vs prior session';
    const note = notes.find(note => note.session_id === item.id)?.body;
    return `<li><strong>${totalOf(item)} / ${item.scale_max * 3} · ${fmt(item.logged_at)}</strong>
    <small>${dimensionNames.map(name => dimensionLabels[name] + ' ' + item[name]).join(' · ')}</small>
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
  if(page==='portal') {
    void showNextSession($('portal-athlete')?.value||profiles[0]?.id,$('portal-next'),true);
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
      : section==='progress' ? $('athlete-preview-next')
      : section==='home' ? $('athlete-home-next') : null;
    if(target) void showNextSession(selected,target,true);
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
    target.innerHTML=plans.length?planRows(plans,false):'<p>No saved workouts yet.</p>';
  } catch(error) {
    if (target.isConnected&&target.dataset.athlete===id) target.textContent='Saved workouts could not be loaded. '+explain(error);
  }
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
  if(outline) outline.innerHTML=`<div class="eyebrow">${next?'TODAY’S PLAN':'WORKOUT OUTLINE'}</div>${exercises.length?compactWorkoutMarkup(next?.title||'Assigned workout',next?.scheduled_on||'Assigned plan',exercises):'<p>Assign a workout before starting the timer.</p>'}`;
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
        session_prompts:['What are you grateful for?','What are you proud of?','What are you looking forward to?','Are you safe, supported, believed in and loved?'],homework_display:[],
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
    const homework = $('portal-homework');
    if (homework) homework.dataset.athlete = id;
    showHomework(id, homework);
    if (isFamily()) void loadFamilyGritCards(id,$('portal-grit-card-list'));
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
  try {
    const [plans, records, extras] = await Promise.all([readSchedule(id), get(scoring), get(other)]);
    if (!target.isConnected || $(mode === 'session' ? 'score-athlete' : 'portal-athlete')?.value !== id) return;
    target.innerHTML = plans.length ? planRows(plans,mode === 'session') : '<p>No sessions assigned.</p>';
    if (mode === 'session') {
      showSessionIdentity(id,plans);
      void syncDisplayIdentity(id,plans);
      for (const button of target.querySelectorAll('[data-open-assigned]')) button.addEventListener('click', () =>
        showWorkoutFullscreen(id,plans[Number(button.dataset.openAssigned)]));
      for (const button of target.querySelectorAll('[data-load-assigned]')) button.addEventListener('click', () => {
        loadSessionStages(plans[Number(button.dataset.loadAssigned)].exercises);
        $('session-length').value = String(sessionMinutes);
        paintSessionStages();
        $('session-clock').scrollIntoView({block:'nearest'});
      });
      side.innerHTML = scoreHistory(records, extras);
      return;
    }
    progress.innerHTML = scoreHistory(records);
    const rows = extras.map(item => `<li><strong>${escape(item.test)}</strong><small>${escape(item.value)} ${escape(item.unit)} · ${fmt(item.measured_at)}</small></li>`);
    side.innerHTML = rows.length ? `<ul class="list">${rows.join('')}</ul>` : '<p>No results recorded.</p>';
  } catch (error) { if (target.isConnected) target.textContent = side.textContent = explain(error); }
}
async function loadSessionHomework(id,target,allowSubmit=false) {
  if(!target)return;
  target.dataset.athlete=id||'';
  if(!id){target.textContent='Choose an athlete to see session homework.';return;}
  target.textContent='Loading session homework…';
  try {
    const [rows,assigned]=await Promise.all([
      get(db.from('grit_session_reflections').select('id,session_date,workout_title,homework_movement,homework_levels,homework_due_on,homework_choice,homework_agreed,self_effort,self_resilience,self_willingness,coach_feedback,homework_photo_path,created_at')
        .eq('athlete_id',id).not('homework_movement','is',null).order('created_at',{ascending:false}).limit(3)),
      get(db.from('grit_homework_assignments').select('id,due_on,options,selected_option,assigned_at,athlete_ideas,homework_agreed,homework_photo_path')
        .eq('athlete_id',id).order('assigned_at',{ascending:false}).limit(3))
    ]);
    if(!target.isConnected||target.dataset.athlete!==id)return;
    const entries=[
      ...assigned.map(row=>({kind:'assigned',at:row.assigned_at,row})),
      ...rows.map(row=>({kind:'closeout',at:row.created_at,row}))
    ].sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,5);
    target.innerHTML=entries.length?(await Promise.all(entries.map(async entry=>{
      const row=entry.row;
      if(entry.kind==='assigned'){
        const levels=Array.isArray(row.options)?row.options:[];
        const movement=levels[0]?.movement||'Homework movement';
        const chosen=levels[Number(row.selected_option)-1];
        let photo='';
        if(row.homework_photo_path){try{photo=(await get(db.storage.from('grit-session-photos').createSignedUrl(row.homework_photo_path,28800))).signedUrl||'';}catch{}}
        return `<article class="session-homework-assignment"><div class="eyebrow">COACH-ASSIGNED HOMEWORK · DUE ${escape(fmt(row.due_on))}</div>
          <h3>${escape(movement)}</h3><p>One movement · choose the level that fits your week.</p>
          <div class="homework-tier-display">${levels.map((level,index)=>`<div class="${Number(row.selected_option)===index+1?'is-chosen':''}"><strong>${escape(level.label||`Level ${index+1}`)}</strong><span>${escape(level.sets)} sets · ${escape(level.reps)}</span></div>`).join('')}</div>
          ${chosen?`<p class="homework-choice-note">Athlete chose: <strong>${escape(chosen.label)}</strong>${row.homework_agreed?' · Agreed':''}</p>`:''}
          ${photo?`<figure class="homework-success-photo"><img src="${escape(photo)}" alt="Athlete’s homework celebration photo"><figcaption>One step taken. Keep building.</figcaption></figure>`:''}
          ${row.athlete_ideas?`<div class="homework-choice-note"><strong>Your ideas</strong>${compactNoteMarkup(row.athlete_ideas,'Read ideas')}</div>`:''}
        </article>`;
      }
      const levels=Array.isArray(row.homework_levels)?row.homework_levels:[];
      let photo='';
      if(row.homework_photo_path){try{photo=(await get(db.storage.from('grit-session-photos').createSignedUrl(row.homework_photo_path,28800))).signedUrl||'';}catch{}}
      return `<article class="session-homework-assignment"><div class="eyebrow">SESSION HOMEWORK · DUE ${escape(fmt(row.homework_due_on))}</div>
        <h3>${escape(row.homework_movement)}</h3><p>${escape(row.workout_title)} · session ${escape(fmt(row.session_date))}</p>
        ${row.homework_choice?`<p class="homework-choice-note">Athlete chose: <strong>${escape(row.homework_choice)}</strong>${row.homework_agreed?' · Agreed':''}</p>`:''}
        <div class="homework-tier-display">${levels.map(level=>`<div class="${level.label===row.homework_choice?'is-chosen':''}"><strong>${escape(level.label)}</strong><span>${escape(level.sets)} sets · ${escape(level.reps)}</span></div>`).join('')}</div>
        ${photo?`<figure class="homework-success-photo"><img src="${escape(photo)}" alt="Athlete’s homework commitment photo"><figcaption>One step taken. Keep building.</figcaption></figure>`:''}
        ${(row.self_effort||row.self_resilience||row.self_willingness)?`<p class="homework-choice-note">Session self-check · Effort ${escape(row.self_effort||'—')} · Resilience ${escape(row.self_resilience||'—')} · Willingness ${escape(row.self_willingness||'—')}</p>`:''}
        ${row.coach_feedback?`<div class="homework-choice-note"><strong>Coach note</strong>${compactNoteMarkup(row.coach_feedback,'Read feedback')}</div>`:''}
      </article>`;
    }))).join(''):'<p>No homework assigned yet. A coach can add it independently from the athlete profile.</p>';
  } catch(error){if(target.isConnected&&target.dataset.athlete===id)target.textContent='Session homework could not be loaded. '+explain(error);}
}
function showHomework(id, target) {
  if (!target) return;
  target.hidden = !id;
  target.innerHTML = '<div class="eyebrow">SESSION HOMEWORK</div><div id="portal-homework-assignment"></div>';
  if (id) void loadSessionHomework(id,$('portal-homework-assignment')||target,isAthlete());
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

const resetValue = { next_rep:5, within_set:4, next_set:3, later:2, not_yet:1 };
function reflectionScore(row) {
  const ratings=[row.effort,row.focus,row.discipline,row.hope,row.integrity,row.contribution]
    .filter(value=>value!==null&&value!==undefined&&value!=='').map(Number).filter(Number.isFinite);
  let total=ratings.reduce((sum,value)=>sum+value,0), weight=ratings.length;
  if (resetValue[row.reset_speed]) { total+=resetValue[row.reset_speed]*2; weight+=2; }
  return weight ? (total/weight-1)*25 : null;
}
async function loadGritLevel(id,target) {
  if(!target||!id||!isAthlete()) return;
  target.dataset.athlete=id;
  target.textContent='Loading your 30-day personal trend…';
  try {
    const since=new Date(Date.now()-60*86400000).toISOString();
    const [rows,sessions]=await Promise.all([
      get(db.from('grit_self_reflections').select('effort,focus,discipline,hope,integrity,contribution,reset_speed,submitted_at')
      .eq('athlete_id',id).gte('submitted_at',since).order('submitted_at',{ascending:false}).limit(100)),
      get(db.from('grit_session_logs').select('effort,attitude,resilience,scale_max,logged_at')
        .eq('athlete_id',id).gte('logged_at',since).order('logged_at',{ascending:false}).limit(100)),
    ]);
    if(!target.isConnected||target.dataset.athlete!==id) return;
    const now=Date.now(), inWindow=(row,key,older)=>{
      const age=now-Date.parse(row[key]);
      return older ? age>30*86400000&&age<=60*86400000 : age<=30*86400000;
    };
    const period=(older)=>({
      reflections:rows.filter(row=>inWindow(row,'submitted_at',older)),
      sessions:sessions.filter(row=>inWindow(row,'logged_at',older)),
    });
    const current=period(false), prior=period(true);
    const mean=list=>list.length?list.reduce((sum,value)=>sum+value,0)/list.length:null;
    const selfMean=window=>mean(window.reflections.map(reflectionScore).filter(Number.isFinite));
    const sessionMean=window=>mean(window.sessions.map(row=>(Number(row.effort)+Number(row.attitude)+Number(row.resilience))/(3*Number(row.scale_max))*100).filter(Number.isFinite));
    const blend=(window,self,session)=>window.reflections.length<2||window.sessions.length<2||self===null||session===null?null:self*.65+session*.35;
    const currentSelf=selfMean(current), currentSession=sessionMean(current), currentLevel=blend(current,currentSelf,currentSession);
    const priorLevel=blend(prior,selfMean(prior),sessionMean(prior));
    const badge=currentLevel===null?'<strong class="grit-level-number">—</strong>':'<strong class="grit-level-number">'+Math.round(currentLevel)+'</strong>';
    const message=currentLevel===null
      ? `<p>Build a fuller picture with at least two weekly reflections and two coached sessions in the last 30 days. This trend combines reflection with practice; neither one tells the whole story.</p>`
      : priorLevel===null
        ? `<p>Your current 30-day blend is taking shape. Keep checking in and training; the previous-month comparison will appear when it has enough history.</p>`
        : `<p>Last 30 days: <strong>${Math.round(currentLevel)}</strong> · Previous 30 days: <strong>${Math.round(priorLevel)}</strong> · ${currentLevel-priorLevel>1?'+':''}${Math.round(currentLevel-priorLevel)} points.</p>`;
    const parts=`<div class="grit-level-components"><span>Reflection ${currentSelf===null?'—':Math.round(currentSelf)}</span><span>Session trend ${currentSession===null?'—':Math.round(currentSession)}</span><span>Approved GRIT Cards count as community practice, not points.</span></div>`;
    target.innerHTML=`<div class="grit-level-readout"><span>YOUR PERSONAL 30-DAY TREND</span>${badge}</div>${message}${parts}<p class="field-help">Reflection is 65% and coached session averages are 35% when both are available. The score is a coaching signal, not a measure of your worth or full impact. Your personal notes never appear on the gym display or family portal.</p>`;
  } catch(error) {
    if(target.isConnected&&target.dataset.athlete===id) target.textContent='Your personal GRIT trend is unavailable right now. '+explain(error);
  }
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
      if (location.hash === (athleteLink?'#portal/athlete/':'#portal/access/') + token) history.replaceState(null,'',athleteLink?'#profile':'#portal');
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

function bindRoster() {
  bindShare();
  listen('roster-login','click', () => openCoachPin());
  if (!isCoach()) return;
  bindRosterRecords();
  const coach = user?.id;
  formAction('profile-form', async (data, form) => {
    const display_name = data.name.trim();
    if (!display_name) throw new Error('Enter a display name.');
    const values = { display_name, sport:data.sport.trim(), position:data.position.trim(), grit_motto:data.motto.trim(),
      goals:data.goals.trim(), strengths:data.strengths.trim(), development_focus:data.development_focus.trim() };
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
  formAction('coach-homework-form',async(data,form)=>{
    const athleteId=form.dataset.athlete;
    if(!athleteId||!coached().some(item=>item.id===athleteId))throw new Error('Choose an athlete before assigning homework.');
    const movement=String(data.movement||'').trim();
    if(!movement||!workoutPicker.some(item=>item.name===movement))throw new Error('Choose one movement from the exercise library.');
    if(!data.due_on)throw new Error('Choose a homework due date.');
    const levels=[
      {label:'Have fun',sets:Number(data.fun_sets),reps:String(data.fun_reps||'').trim()},
      {label:'Get better',sets:Number(data.better_sets),reps:String(data.better_reps||'').trim()},
      {label:'Be gritty',sets:Number(data.gritty_sets),reps:String(data.gritty_reps||'').trim()},
    ];
    if(levels.some(level=>!Number.isInteger(level.sets)||level.sets<1||level.sets>5||!level.reps||level.reps.length>40))throw new Error('Enter valid sets and reps or time for all three homework levels.');
    await get(db.from('grit_homework_assignments').insert({athlete_id:athleteId,due_on:data.due_on,
      options:levels.map(level=>({...level,movement}))}).select('id').single());
    form.elements.movement.value='';
    const status=$('coach-homework-status');if(status)status.textContent='Assigned. It now appears in the athlete’s Homework section without requiring session closeout.';
    await loadSessionHomework(athleteId,$('roster-homework-assignment'),false);
  },message=>{const status=$('coach-homework-status');if(status)status.textContent=message;});
  const editRosterProfile = id => {
    const item = coached().find(a=>a.id===id);
    selected = item?.id || '';
    const form = $('profile-form');
    const fields = form.elements;
    form.reset();
    fields.id.value = item?.id || '';
    for (const [field,key] of [['name','display_name'],['sport','sport'],['position','position'],['motto','grit_motto'],['goals','goals'],['strengths','strengths'],['development_focus','development_focus']]) fields[field].value = item?.[key] || '';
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
    const homeworkForm=$('coach-homework-form');
    if(homeworkForm){homeworkForm.dataset.athlete=item?.id||'';homeworkForm.hidden=!item;homeworkForm.reset();if(homeworkForm.elements.due_on)homeworkForm.elements.due_on.value=today(7);}
    const homeworkStatus=$('coach-homework-status');if(homeworkStatus)homeworkStatus.textContent='';
    void loadSessionHomework(item?.id || '',$('roster-homework-assignment'),false);
    void loadCoachAthleteDrafts($('coach-athlete-drafts'),item?.id||'');
    void showPrivateNotes(item?.id || '');
    const importedNotes = $('coach-imported-progress-notes');
    if (importedNotes) importedNotes.hidden = !item;
    void showImportedProgressNotes(item?.id || '',$('coach-imported-progress-list'));
    const pastedNotesForm=$('coach-google-notes-form');
    if(pastedNotesForm){pastedNotesForm.dataset.athlete=item?.id||'';pastedNotesForm.hidden=!item;pastedNotesForm.reset();pastedNotesForm.elements.note_date.value=today();$('coach-google-notes-status').textContent='';}
    loadRosterRecords(item?.id || '');
    void showRosterPlans(item?.id || '');
    void showNextSession(item?.id || '',$('roster-next'));
  };
  listen('roster-athlete','change',event => editRosterProfile(event.target.value === '__new' ? '' : event.target.value));
  listen('roster-create-workout','click',event => {
    const athlete = coached().find(profile => profile.id === selected);
    if (!athlete) { event.preventDefault(); return announce('Choose an athlete before building a workout.'); }
    event.preventDefault();
    selected = athlete.id;
    workoutAthleteIntent = athlete.id;
    lastSavedPlan = null;
    location.hash='#program';
    startCommandVoice('workout');
  });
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
    const selectedExercises=slots.map(([key,section,sets,reps,rest])=>{
      const exercise=workoutPicker.find(item=>item.name===data[key]);
      if(!exercise) throw new Error('Choose one exercise for '+section.toLowerCase()+'.');
      return {...exercise,section,sets,reps,rest,cue:exercise.reviewRequired?'':exercise.cue};
    });
    preview=[{scheduled_on:data.scheduled_on,title:data.title.trim(),exercises:selectedExercises}];
    planOwner=athlete.id; selected=athlete.id; injuryReviewRequired=false;
    $('plan-preview').innerHTML=editablePlan();
    $('plan-for').textContent='Custom draft for '+athlete.display_name+'. Review each prescription and adjust it to the athlete before saving.';
    $('publish-plan').disabled=true; $('print-plan').disabled=true;
    $('view-workout-draft').hidden=true;
    $('generator-disclosure').open=false;
    $('workout-review').scrollIntoView({block:'start',behavior:'smooth'});
    announce('Five-part workout draft opened. Review the prescriptions before saving.');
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
    injuryReviewRequired=false;$('injury-review-gate').hidden=true;$('injury-notes').value='';$('confirm-injury-review').checked=false;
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
  listen('injury-notes','input', () => {
    if (!preview.length) return;
    const note = $('injury-notes').value.trim();
    $('injury-review-text').textContent = note;
    $('confirm-injury-review').checked = false;
    injuryReviewRequired = Boolean(note);
    $('injury-review-gate').hidden = !injuryReviewRequired;
    updateAssignment();
  });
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
    $('brief-athlete-status').textContent='Workout athlete locked to '+intentProfile.display_name+'. Dictate the focus and duration; you do not need to repeat their name.';
    if (!pendingVoiceWorkoutText && !$('workout-brief').value) $('workout-brief').value='30-minute workout for '+intentProfile.display_name+'. ';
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
    setup.elements.minutes.value = '25';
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
      minutes:+data.minutes, backFriendly:data.backFriendly === 'on' || brief.caution || /\b(back|lumbar)\b/i.test(injuryNotes), rotation:brief.rotation || data.focus === 'rotation',
      core:brief.core, drive:brief.drive, reps:+data.reps, speedReps:+data.speedReps,
      development:data.development || goal, groups:[], seed:crypto.getRandomValues(new Uint32Array(1))[0] % 1000000,
      position:data.position || profile?.position || '', sport:brief.sport || data.sport };
    if (brief.pain) throw new Error('The brief mentions pain or injury. Review readiness with the appropriate professional before prescribing. Edit the brief after review.');
    preview = data.mode === 'single' ? [makeTimedWorkout({...settings,minutes:25,development:settings.development||data.focus_group},data.start)] : makePlan(settings).map((item,index)=>({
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
    injuryReviewRequired = Boolean(injuryNotes);
    $('injury-review-gate').hidden = !injuryReviewRequired;
    $('injury-review-text').textContent = injuryNotes;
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
    const load = event.target.closest('[data-load-session]');
    if (load) {
      loadSessionStages(preview[Number(load.dataset.loadSession)].exercises);
      selected = planOwner;
      location.hash = '#session';
      return;
    }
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
    const rows = preview.map(item => ({
      ...item, id: item.id ||= crypto.randomUUID(), athlete_id: owner,
    }));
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
function left(state) {
  return state.ends_at ? Math.max(0, Math.ceil((Date.parse(state.ends_at) - Date.now()) / 1000)) : state.seconds;
}
function paintClock(state) {
  if (!$('clock') || !state) return;
  const time = left(state);
  const text = String(Math.floor(time / 60)).padStart(2,'0') + ':' + String(time % 60).padStart(2,'0');
  if ($('clock').textContent !== text) $('clock').textContent = text;
  if ($('display-phase')) $('display-phase').textContent = state.phase === 'work' ? 'WORK' : 'REST';
  if ($('display-feedback')) $('display-feedback').textContent = feedbackCopy[state.feedback] || '';
  if ($('display-score-moment')) $('display-score-moment').textContent = state.score_message || '';
  if ($('display-athlete')) $('display-athlete').textContent = state.athlete_name || 'Ready for the next athlete';
  if ($('display-context')) $('display-context').textContent = state.athlete_context || 'GRIT training session';
  if ($('display-session-title')) $('display-session-title').textContent = state.session_title || 'Select an athlete on the Session Floor';
  if ($('display-next')) $('display-next').textContent = state.next_session || 'Next session will appear here';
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
  const homework=$('display-homework');
  const stateLabels={opening:'BEFORE WE TRAIN · ARRIVE WITH INTENTION',training:'LIVE SESSION · KEEP BUILDING',wrapup:'BE BOLD · CLOSE WITH INTENTION',homework:'HOMEWORK · ONE MOVEMENT · THREE WAYS',idle:'READY FOR GRIT'};
  if(promptState)promptState.textContent=stateLabels[state.session_prompt_state]||stateLabels.idle;
  if(prompts&&Array.isArray(state.session_prompts))prompts.innerHTML=state.session_prompts.map(item=>`<li>${escape(item)}</li>`).join('')||'<li>Work the plan. Better than yesterday.</li>';
  if(homework&&Array.isArray(state.homework_display))homework.innerHTML=state.homework_display.length?`<div class="tv-homework-title">${escape(state.homework_display[0].movement||'Homework movement')}</div><div class="tv-homework-levels">${state.homework_display.map(level=>`<span class="${level.chosen?'is-chosen':''}"><strong>${escape(level.label)}</strong>${level.chosen?'<small>ATHLETE CHOICE</small>':''}<small>${escape(level.sets)} sets · ${escape(level.reps)}</small></span>`).join('')}</div>`:'';
  for (const name of dimensionNames) {
    const value = state['score_'+name];
    const meter = $('display-score-'+name), output = $('display-value-'+name);
    if (meter && Number.isFinite(Number(value))) { meter.max = Number(state.score_max) || 100; meter.value = Number(value); }
    if (output) output.textContent = Number.isFinite(Number(value)) ? String(value) : '—';
  }
  if ($('display-score-total')) $('display-score-total').textContent = dimensionNames.every(name=>Number.isFinite(Number(state['score_'+name])))
    ? dimensionNames.reduce((sum,name)=>sum+Number(state['score_'+name]),0)+' / '+((Number(state.score_max)||100)*3) : '—';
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
function setSessionDisplayPrompts(state,prompts,homework=[]){
  const update={session_prompt_state:state,session_prompts:prompts,homework_display:homework};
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
function validDuration() {
  const seconds = Number($('duration')?.value);
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 600 ? seconds : null;
}
let sessionMinutes = 30;
let sessionStages = defaultStages(sessionMinutes);
let sessionTime = {seconds:1800,ends_at:null};

function defaultStages(minutes) {
  return [['Stretch & prep',2],['Core & rotation',minutes === 25 ? 6 : 7],
    ['Main lift & leg drive',minutes === 25 ? 9 : 11],['Movement, speed & agility',minutes === 25 ? 8 : 10]];
}
function resetSessionClock() {
  sessionTime = {seconds:sessionMinutes * 60,ends_at:null};
}
function paintSessionClock() {
  const output = $('session-clock');
  if (!output) return;
  const time = left(sessionTime);
  output.textContent = Math.floor(time/60) + ':' + String(time%60).padStart(2,'0');
  let elapsed = sessionMinutes*60-time;
  const stage = time > 0 ? sessionStages.find(([,minutes]) => (elapsed -= minutes*60) < 0)?.[0] : 'Session complete';
  if ($('session-stage').textContent !== stage) $('session-stage').textContent = stage || '';
  if(stage==='Session complete'&&liveSessionReflectionId) revealSessionWrapup();
}
function loadSessionStages(exercises) {
  const segments = new Map();
  for (const item of exercises) {
    if (item.section && item.minutes) segments.set(item.section,(segments.get(item.section) || 0) + item.minutes);
  }
  if (!segments.size) return;
  sessionStages = [...segments];
  sessionMinutes = sessionStages.reduce((sum,[,minutes]) => sum + minutes,0);
  resetSessionClock();
}
function paintSessionStages() {
  $('session-segments').innerHTML = sessionStages.map(([label,minutes]) =>
    `<li>${escape(label)} · ${minutes} min</li>`).join('');
  paintSessionClock();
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
    ${item.cue ? `<small>${escape(item.cue)}</small>` : ''}</span></label>`).join('');
  $('fullscreen-workout-count').textContent = completed.size + ' of ' + plan.exercises.length + ' completed';
  if (!dialog.open) dialog.showModal();
  paintWorkoutClock();
}
function paintWorkoutClock() {
  if (!$('workout-fullscreen').open) return;
  const time = left(sessionTime);
  const label = Math.floor(time/60) + ':' + String(time%60).padStart(2,'0');
  if ($('fullscreen-workout-clock').textContent !== label) $('fullscreen-workout-clock').textContent = label;
}
listen('close-workout-fullscreen','click',()=> $('workout-fullscreen').close());
listen('fullscreen-workout-list','change',event => {
  if (!openWorkout || !event.target.matches('[data-complete]')) return;
  const index = Number(event.target.dataset.complete);
  if (event.target.checked) openWorkout.completed.add(index);
  else openWorkout.completed.delete(index);
  $('fullscreen-workout-count').textContent = openWorkout.completed.size + ' of ' + openWorkout.total + ' completed';
});
listen('fullscreen-workout-start','click',()=> $('session-start')?.click());
listen('fullscreen-workout-pause','click',()=> $('session-pause')?.click());

function bindSessionClock() {
  paintSessionStages();
    listen('session-homework-photo','change',event=>{
      const file=event.target.files?.[0],preview=$('session-homework-photo-preview');
      if(!preview)return;
      if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
      if(!file){preview.hidden=true;preview.removeAttribute('src');preview.dataset.objectUrl='';return;}
      preview.dataset.objectUrl=URL.createObjectURL(file);preview.src=preview.dataset.objectUrl;preview.hidden=false;
    });
    listen('session-open-form','change',()=>{
      const statuses=['safe_status','supported_status','believed_status','loved_status'].map(name=>$('session-open-form')?.elements[name]?.value||'');
      const followup=$('session-safety-followup');
      if(followup)followup.textContent=statuses.some(value=>value&&value!=='yes')?'Please check in privately before continuing. The athlete can share only what they are comfortable sharing.':'';
    });
    listen('session-length','change', () => {
    sessionMinutes = Number($('session-length').value);
    sessionStages = defaultStages(sessionMinutes);
    resetSessionClock();
    paintSessionStages();
  });
  listen('session-start','click', async () => {
    const athlete=coached().find(item=>item.id===$('score-athlete')?.value);
    const form=$('session-open-form');
    if(!athlete||!form)return announce('Choose an athlete before starting the session.');
    if(!liveSessionPlan?.exercises?.length)return announce('Assign the athlete’s exact workout before starting the session.');
    if (sessionTime.ends_at && left(sessionTime) > 0) return;
    if(!liveSessionReflectionId){
      const data=new FormData(form);
      const id=crypto.randomUUID();
      const record=await get(db.from('grit_session_reflections').insert({id,athlete_id:athlete.id,coach_id:user.id,
        training_id:liveSessionPlan?.id||null,session_date:liveSessionPlan?.scheduled_on||today(),
        workout_title:liveSessionPlan?.title||'GRIT Training Session',grateful_for:String(data.get('grateful_for')||'').trim(),
        proud_of:String(data.get('proud_of')||'').trim(),looking_forward:String(data.get('looking_forward')||'').trim()||null,
        safe_status:String(data.get('safe_status')||'').trim()||null,supported_status:String(data.get('supported_status')||'').trim()||null,
        believed_status:String(data.get('believed_status')||'').trim()||null,loved_status:String(data.get('loved_status')||'').trim()||null}).select('id').single());
      liveSessionReflectionId=record.id;
      const statuses=['safe_status','supported_status','believed_status','loved_status'].map(name=>String(data.get(name)||'').trim()).filter(Boolean);
      const followup=statuses.some(value=>value!=='yes');
      const hasAnswers=['grateful_for','proud_of','looking_forward',...['safe_status','supported_status','believed_status','loved_status']].some(name=>String(data.get(name)||'').trim());
      $('session-open-status').textContent=followup?'Check-in saved. Please check in privately before continuing.':hasAnswers?'Check-in saved. The session is ready.':'Check-in skipped. The session is ready.';
    }
    if (!left(sessionTime)) resetSessionClock();
    sessionTime.ends_at = new Date(Date.now()+sessionTime.seconds*1000).toISOString();
    paintSessionClock();
    setSessionDisplayPrompts('training',[]);
    announce('Session started. Finish with Be Bold, a reflection and one three-level homework movement.');
  });
  listen('session-pause','click', () => {
    sessionTime = {seconds:left(sessionTime),ends_at:null};
    paintSessionClock();
  });
  listen('session-reset','click', () => { resetSessionClock(); paintSessionClock(); });
  listen('session-finish','click',()=>{
    if(!liveSessionReflectionId)return announce('Start the session first. The opening check-in is optional.');
    sessionTime={seconds:left(sessionTime),ends_at:null};paintSessionClock();revealSessionWrapup();
  });
  listen('cancel-session-wrapup','click',()=>{if($('session-wrapup'))$('session-wrapup').hidden=true;});
  formAction('session-close-form',async(data,form)=>{
    if(!liveSessionReflectionId)throw new Error('Start the session before saving its closeout.');
    const athleteId=$('score-athlete').value;
    const levels=[
      {label:'Have fun',sets:Number(data.fun_sets),reps:data.fun_reps.trim()},
      {label:'Get better',sets:Number(data.better_sets),reps:data.better_reps.trim()},
      {label:'Be gritty',sets:Number(data.gritty_sets),reps:data.gritty_reps.trim()},
    ];
    const photoFile=data.homework_photo;
    const hasPhoto=photoFile instanceof File&&photoFile.size>0;
    if(hasPhoto&&data.homework_photo_consent!=='on')throw new Error('Get the athlete’s okay before saving their celebration photo.');
    if(hasPhoto&&(!photoFile.type.startsWith('image/')||photoFile.size>25*1024*1024))throw new Error('Choose an image under 25 MB for the optional homework photo.');
    let photoPath=null;
    if(hasPhoto){
      const photo=await cleanProfilePhoto(photoFile);
      if(photo.size>5*1024*1024)throw new Error('This photo is still larger than 5 MB after preparation. Choose a smaller photo.');
      photoPath=`${athleteId}/${liveSessionReflectionId}.jpg`;
      await get(db.storage.from('grit-session-photos').upload(photoPath,photo,{upsert:true,contentType:'image/jpeg',cacheControl:'3600'}));
    }
    for(const level of levels)level.chosen=level.label===data.homework_choice;
    const homeworkExisting=await get(db.from('grit_homework_assignments').select('id').eq('session_reflection_id',liveSessionReflectionId).maybeSingle());
    if(!homeworkExisting) {
      await get(db.from('grit_homework_assignments').insert({athlete_id:athleteId,due_on:data.homework_due_on,
        options:levels.map(({label,sets,reps})=>({label,sets,reps,movement:data.homework_movement})),
        selected_option:levels.findIndex(level=>level.label===data.homework_choice)+1,
        homework_agreed:data.homework_agreed==='on',homework_agreed_at:data.homework_agreed==='on'?new Date().toISOString():null,
        homework_photo_path:photoPath,session_reflection_id:liveSessionReflectionId}).select('id').single());
    }
    await get(db.from('grit_session_reflections').update({be_bold_movement:data.be_bold_movement,
      learned:data.learned.trim(),takeaway:data.takeaway.trim(),
      self_effort:data.self_effort?Number(data.self_effort):null,self_resilience:data.self_resilience?Number(data.self_resilience):null,self_willingness:data.self_willingness?Number(data.self_willingness):null,
      coach_feedback:String(data.coach_feedback||'').trim()||null,
      status:'complete',completed_at:new Date().toISOString()})
      .eq('id',liveSessionReflectionId).eq('athlete_id',athleteId).select('id').single());
    $('session-close-status').textContent='Saved. The athlete’s homework is now on their home and profile.';
    form.querySelectorAll('input,select,textarea,button[type=submit]').forEach(input=>{input.disabled=true;});
    form.querySelector('button[type=submit]')?.setAttribute('data-locked','true');
    setSessionDisplayPrompts('homework',[
      `Be Bold · ${data.be_bold_movement}`,
      'What did you learn?',
      'What understanding are you leaving with, and how are you better because of it?',
      `Self-check · Effort ${data.self_effort||'—'} · Resilience ${data.self_resilience||'—'} · Willingness ${data.self_willingness||'—'}`,
      `Homework agreed · ${data.homework_choice}`,
    ],levels.map(level=>({...level,movement:data.homework_movement})));
    await loadSessionHomework(athleteId,$('roster-homework-assignment'),false);
    announce(`Session reflection saved. The athlete chose ${data.homework_choice}${hasPhoto?' and added a celebration photo':''}.`);
    liveSessionReflectionId='';
  });
}
function revealSessionWrapup(){
  const panel=$('session-wrapup');
  if(panel?.hidden){
    panel.hidden=false;
    setSessionDisplayPrompts('wrapup',[
      'Be Bold · What movement represents you and brings your energy up?',
      'What did you learn?',
      'What understanding are you leaving with, and how are you better because of it?',
      'Rate your Effort, Resilience and Willingness from 1–5.',
      'Choose a homework level, then say: “I understand my homework and agree.”',
    ]);
    announce('Session complete. Set homework, make room for the athlete’s choice, and finish the check-in.');
  }
}
function bindSession() {
  bindCalendar();
  bindSessionClock();
  paintClock(timer);
  $('phase').value = timer.phase;
  $('feedback').value = timer.feedback;
  listen('feedback','change', () => { timer = { ...timer, feedback:$('feedback').value }; syncTimer(); });

  pairUI();
  listen('start', 'click', () => {
    const seconds = validDuration();
    if (!seconds) return announce('Enter a duration from 1 to 600 seconds.');
    timer = { ...timer, phase: $('phase').value, seconds, ends_at:new Date(Date.now() + seconds * 1000).toISOString() };
    syncTimer();
  });
  listen('pause', 'click', () => {
    if (!timer.ends_at) return;
    timer = { ...timer, seconds:left(timer), ends_at:null };
    if (timer.seconds) $('duration').value = timer.seconds;
    syncTimer();
  });
  listen('reset', 'click', () => {
    timer = { ...timer, phase:$('phase').value, seconds:45, ends_at:null };
    $('duration').value = 45;
    syncTimer();
  });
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
  let recordId;
  let scoringRequestSequence=0;
  let lastVoiceCueText='';
  let lastVoiceCueAt=0;
  let lastVoiceCueRequest=0;
  let scoreMoment='';
  let lastNegativeDimension='';
  const scoreBox = $('grit-scores');
  if (scoreAthlete !== $('score-athlete').value) { scoreAthlete = $('score-athlete').value; scores = startingScores(); scoreMoment=''; lastNegativeDimension=''; }
  scoreBox.innerHTML = '<output id="grit-total" aria-live="polite"></output>' + dimensionNames.map(name => `<div class="score-item"><div>
    <strong>${dimensionLabels[name]}</strong><small>${dimensions[name]}</small>
    <meter id="meter-${name}" aria-label="${name} score" min="0" max="${scoreScale.max}" value="0"></meter></div>
    <div class="actions"><button class="secondary" type="button" data-dimension="${name}" data-direction="-1" aria-label="Decrease ${dimensionLabels[name]}">−</button>
    <output id="score-${name}"></output><button class="secondary" type="button" data-dimension="${name}" data-direction="1" aria-label="Increase ${dimensionLabels[name]}">+</button></div>
    </div>`).join('');
  const paintScores = () => {
    dimensionNames.forEach(name => {
      $('score-' + name).textContent = scores[name];
      $('meter-' + name).max = scoreScale.max;
      $('meter-' + name).value = scores[name];
    });
    $('grit-total').textContent = 'GRIT ' + totalOf(scores) + ' / ' + scoreScale.max * 3;
    $('dock-resilience').textContent = 'Deduct resilience −' + scoreScale.step;
    const moment=$('session-score-moment'); if(moment) moment.textContent=scoreMoment||'The next choice can change the moment.';
    displayIdentity = { ...displayIdentity, score_effort:scores.effort, score_attitude:scores.attitude,
      score_resilience:scores.resilience, score_max:scoreScale.max, score_message:scoreMoment };
    paintClock({ ...timer, ...displayIdentity });
    channel?.postMessage({ ...timer, ...displayIdentity });
    if (pairing) {
      const token=pairing, scoresNow={ score_effort:scores.effort, score_attitude:scores.attitude, score_resilience:scores.resilience, score_max:scoreScale.max, score_message:scoreMoment };
      writes = writes.catch(()=>{}).then(async()=>{ if (pairing===token) await get(db.from('grit_display').update(scoresNow).eq('token',token).select('token').single()); })
        .catch(error=>{ if ($('pair-status')) $('pair-status').textContent='Display score sync failed. '+explain(error); });
    }
  };
  paintScores();
  const changeScore = (dimension, delta, message) => {
    const before=scores[dimension];
    scores[dimension] = Math.max(0, Math.min(scoreScale.max, before + delta));
    const changed=scores[dimension]-before;
    recordId = undefined;
    if(changed<0) { lastNegativeDimension=dimension; scoreMoment=`${changed} ${dimension[0].toUpperCase()+dimension.slice(1)} · Reset on the next rep.`; }
    else if(changed>0) { scoreMoment=`+${changed} ${dimension[0].toUpperCase()+dimension.slice(1)} · ${lastNegativeDimension===dimension?'Reset recognized.':'Momentum earned.'}`; if(lastNegativeDimension===dimension) lastNegativeDimension=''; }
    paintScores();
    if(message) $('voice-score-status').textContent = message;
  };
  const voiceToggle = $('voice-score-toggle');
  const voiceStatus = $('voice-score-status');
  const beginVoiceScoring = () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      voiceStatus.textContent = 'Live speech recognition is not available in this browser. Try a current version of Chrome or Safari.';
      return;
    }
    if (!$('score-athlete').value) {
      voiceStatus.textContent = 'Select the athlete who will receive voice-scored points first.';
      return;
    }
    try {
      const request = new Speech();
      const requestId=++scoringRequestSequence;
      scoringRecognition = request;
      scoringActive = true;
      request.lang = 'en-US';
      request.continuous = true;
      request.interimResults = true;
      voiceToggle.textContent = 'Stop listening';
      voiceToggle.setAttribute('aria-pressed','true');
      voiceStatus.textContent = 'Listening for score cues for ' + (coached().find(a=>a.id === $('score-athlete').value)?.display_name || 'the selected athlete') + '…';
      request.onresult = event => {
        if (!scoringActive || !voiceStatus.isConnected) return;
        const heard = [];
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) heard.push(event.results[i][0].transcript.trim());
        }
        for (const transcript of heard) applyVoiceScoreCue(transcript,requestId);
      };
      request.onerror = event => {
        if (!scoringActive || scoringRecognition !== request) return;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          stopLiveVoiceScoring();
          voiceStatus.textContent = 'Microphone access was blocked. Allow microphone access for this site in your browser settings, then try again.';
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          stopLiveVoiceScoring();
          voiceStatus.textContent = 'Speech recognition stopped: ' + event.error + '. You can try starting it again.';
        }
      };
      request.onend = () => {
        if (!scoringActive || scoringRecognition !== request) return;
        scoringRecognition = null;
        // Some browsers stop after silence; restart while the coach has opted in.
        setTimeout(() => { if (scoringActive && voiceStatus.isConnected) beginVoiceScoring(); }, 350);
      };
      request.start();
    } catch (error) {
      stopLiveVoiceScoring();
      voiceStatus.textContent = 'Could not start speech recognition. Check microphone permissions and try again.';
    }
  };
  const applyVoiceScoreCue = (transcript,requestId) => {
    let remaining = transcript.toLowerCase().replace(/[’]/g,"'");
    const normalized=remaining.replace(/\s+/g,' ').trim();
    const now=Date.now();
    if(requestId!==lastVoiceCueRequest&&normalized===lastVoiceCueText&&now-lastVoiceCueAt<1400)return;
    lastVoiceCueText=normalized;lastVoiceCueAt=now;lastVoiceCueRequest=requestId;
    const messages = [];
    let automaticText=remaining
      .replace(/\b(?:effort|attitude|willingness|resilience|grit)\s+(?:up|down)\b/g,' ')
      .replace(/\blevel\s+(?:up|down)(?:\s+(?:effort|attitude|willingness|resilience))?\b/g,' ');
    const selectedAthleteId=$('score-athlete').value;
    if(selectedAthleteId===madDawgAthleteId){
      const delayCount=countMatches(automaticText,[
        /\byou(?:'re|\s+are)\s+delaying\b/g,
        /\bmaddie\s+delay(?:ing)?\b/g,
        /\bmad\s+d(?:o|a)wg\s+delay(?:ing)?\b/g,
      ]);
      if(delayCount){
        changeScore('attitude',-5*delayCount,'Delay cue heard · −'+(5*delayCount)+' Willingness. Reset and act on the next cue.');
        messages.push('delay −'+(5*delayCount)+' Willingness');
      }
    }
    const positivePatterns=[
      /\blet'?s\s+go\b/g,/\b(?:good|great|nice|excellent|awesome)\s+job\b/g,
      /\b(?:good|great|excellent|nice)\s+(?:work|rep)\b/g,/\bwell\s+done\b/g,/\bway\s+to\s+go\b/g,
      /\bkeep\s+(?:going|it\s+up)\b/g,/\byou(?:'ve|\s+have)\s+got\s+this\b/g,
      /\byou\s+(?:got|can do)\s+(?:it|this)\b/g,/\byou'?re\s+doing\s+great\b/g,
      /\bproud\s+of\s+you\b/g,/\bthat'?s\s+it\b/g,/\bthere\s+you\s+go\b/g,
    ];
    const countMatches=(text,patterns)=>patterns.reduce((total,pattern)=>total+[...text.matchAll(pattern)].length,0);
    const encouragementCount=countMatches(automaticText,positivePatterns);
    if(encouragementCount){
      changeScore('attitude',encouragementCount,'Encouragement heard · +'+encouragementCount+' Willingness point'+(encouragementCount===1?'':'s')+'.');
      messages.push('encouragement +'+encouragementCount+' Willingness');
    }
    const safetyLanguage=/\b(?:pain|hurt|hurting|injury|injured|sore|break|rest|dizzy|sick|unsafe|stop|need\s+to\s+sit|sit\s+down)\b/.test(automaticText);
    const negativePatterns=[
      /\b(?:i\s+)?(?:can't|cannot)(?!\s+wait\b)(?:\s+(?:do|finish|continue|keep\s+going|handle|move|try|this|it|that))?\b/g,
      /\b(?:i\s+)?(?:won't|will\s+not)(?:\s+(?:do|finish|continue|try|this|it|that))?\b/g,
      /\bi\s+don't\s+want\s+to\b/g,/\bthis\s+sucks\b/g,/\bi\s+hate\s+(?:this|it)\b/g,
      /\bi\s+give\s+up\b/g,/\bi'?m\s+done\b/g,/\bthis\s+is\s+impossible\b/g,
    ];
    const negativeCount=safetyLanguage?0:countMatches(automaticText,negativePatterns);
    if(negativeCount){
      changeScore('resilience',-5*negativeCount,'Self-defeating language heard · −'+(5*negativeCount)+' Resilience. Safety and pain disclosures are not docked.');
      messages.push('negative statement −'+(5*negativeCount)+' Resilience');
    }
    const gritCount=countMatches(automaticText,[/\bresilient\b/g,/\bgritty\b/g,/\bgrit\b/g]);
    if(gritCount){
      changeScore('resilience',5*gritCount,'Resilience recognized · +'+(5*gritCount)+' Resilience.');
      messages.push('resilient/gritty/grit +'+(5*gritCount)+' Resilience');
    }
    const categoryCue = remaining.match(/\b(effort|attitude|willingness|resilience|grit)\s+(up|down)\b|\blevel\s+(up|down)(?:\s+(effort|attitude|willingness|resilience))?\b/);
    if (categoryCue) {
      const spokenCategory = categoryCue[1] || categoryCue[4] || 'effort';
      const category = spokenCategory === 'grit' ? 'effort' : spokenCategory === 'willingness' ? 'attitude' : spokenCategory;
      const direction = categoryCue[2] || categoryCue[3];
      const delta = direction === 'up' ? scoreScale.step : -scoreScale.step;
      changeScore(category,delta,dimensionLabels[category]+' '+direction+' · '+(delta > 0 ? '+' : '−')+Math.abs(delta)+'.');
      messages.push(dimensionLabels[category]+' '+direction);
    } else {
      const up = remaining.match(/\b(?:give|add|award)(?:\s+(?:them|her|him))?\s+(\d+|a|an|one)\s+points?\b/);
      const down = remaining.match(/\b(?:take|remove|deduct)(?:\s+(?:away|from\s+(?:them|her|him)))?\s+(\d+|a|an|one)\s+points?\b/);
      const cue = up || down;
      if (cue) {
        const amount = /^\d+$/.test(cue[1]) ? Math.min(10,Number(cue[1])) : 1;
        const delta = up ? amount : -amount;
        changeScore('effort',delta,(delta > 0 ? '+' : '−')+Math.abs(delta)+' Effort point'+(amount === 1 ? '' : 's')+'.');
        messages.push((delta > 0 ? '+' : '−')+amount+' Effort');
      }
    }
    const closeForm=$('session-close-form');
    if(closeForm&&!$('session-wrapup')?.hidden){
      const numberWord={one:1,two:2,three:3,four:4,five:5};
      const ratingPattern=/\b(effort|resilience|willingness)\s*(?:(?:is|at|a|of|score(?:\s+is)?)\s*)?(one|two|three|four|five|[1-5])\b/g;
      let ratingMatch;const captured=[];
      while((ratingMatch=ratingPattern.exec(remaining))){
        const value=numberWord[ratingMatch[2]]||Number(ratingMatch[2]);
        const select=closeForm.elements['self_'+ratingMatch[1]];
        if(select&&value>=1&&value<=5){select.value=String(value);captured.push(ratingMatch[1]+' '+value);}
      }
      const tier=remaining.match(/\b(?:i\s+(?:choose|chose|pick|picked|will\s+do|am\s+doing)|my\s+choice\s+is)\s+(have\s+fun|get\s+better|be\s+gritty)\b/);
      if(tier){const label=tier[1].replace(/\b\w/g,letter=>letter.toUpperCase());closeForm.elements.homework_choice.value=label;captured.push('homework '+label);}
      if(/\bi\s+(?:understand(?:\s+the)?\s+homework\s+and\s+agree|agree\s+(?:to\s+)?(?:the\s+)?homework)\b/.test(remaining)){
        closeForm.elements.homework_agreed.checked=true;captured.push('homework agreement');
      }
      if(captured.length)voiceStatus.textContent='Closeout captured by voice · '+captured.join(' · ')+'. Review answers and save.';
    }
    if (messages.length) voiceStatus.textContent = transcript + ' · ' + messages.join(' · ');
  };
  listen('voice-score-toggle','click',() => {
    if (scoringActive) {
      stopLiveVoiceScoring();
      voiceToggle.textContent = 'Start listening';
      voiceToggle.setAttribute('aria-pressed','false');
      voiceStatus.textContent = 'Voice scoring is off. Review the score and save the session when ready.';
    } else beginVoiceScoring();
  });
  listen('grit-scores','click', event => {
    const { dimension, direction } = event.target.dataset;
    if (!Object.hasOwn(dimensions, dimension)) return;
    changeScore(dimension,Number(direction)*scoreScale.step,`${dimension[0].toUpperCase()+dimension.slice(1)} adjusted.`);
  });
  listen('dock-resilience','click', () => {
    changeScore('resilience',-scoreScale.step,'Resilience adjusted.');
  });
  listen('scale-apply','click', () => {
    const max = Number($('scale-max').value);
    const start = Number($('scale-start').value);
    const step = Number($('scale-step').value);
    if (![max,start,step].every(Number.isInteger) || max < 1 || max > 1000 || start < 0 ||
        start > max || step < 1 || step > max) return announce('Use a maximum of 1–1000 and a start and step within that scale.');
    scoreScale = { max,start,step };
    scores = startingScores(); scoreMoment=''; lastNegativeDimension=''; recordId = undefined; paintScores();
    announce('Scoring scale applied to the next saved session.');
  });
  listen('score-athlete','change', () => {
    stopLiveVoiceScoring();
    liveSessionReflectionId='';
    $('session-open-form')?.reset();$('session-close-form')?.reset();
    $('session-open-form')?.querySelectorAll('input,select,textarea,button').forEach(input=>input.disabled=false);
    $('session-close-form')?.querySelectorAll('input,select,textarea,button').forEach(input=>{input.disabled=false;delete input.dataset.locked;});
    if($('session-wrapup'))$('session-wrapup').hidden=true;
    if($('session-open-status'))$('session-open-status').textContent='Choose an athlete and review the exact workout. The check-in is encouraged, but optional.';
    if($('session-close-status'))$('session-close-status').textContent='';
    resetSessionClock();paintSessionClock();
    selected = $('score-athlete').value;
    scoreAthlete = selected;
    scores = startingScores(); recordId = undefined; scoreMoment=''; lastNegativeDimension=''; $('notes').value = ''; paintScores();
    showAthlete(selected, 'session');
  });
  listen('notes','input', () => { recordId = undefined; });
  showAthlete($('score-athlete').value, 'session');
  formAction('score-form', async (data, form) => {
    const id = recordId ||= crypto.randomUUID();
    await get(db.rpc('grit_save_score', { record_id:id, athlete:data.athlete, maximum:scoreScale.max,
      starting:scoreScale.start, increment_by:scoreScale.step, effort_score:scores.effort, attitude_score:scores.attitude,
      resilience_score:scores.resilience, private_note:data.notes.trim() }));
    if (form.isConnected) {
      if (recordId === id && form.elements.athlete.value === data.athlete) {
        scores = startingScores(); scoreMoment=''; lastNegativeDimension=''; paintScores(); recordId = undefined; form.elements.notes.value = '';
        await showAthlete(data.athlete, 'session');
      }
      announce('GRIT scores and coach notes saved.');
    }
  });
  listen('dictate','click', event => dictateInto($('notes'), event.currentTarget));
}
function stopLiveVoiceScoring() {
  scoringActive = false;
  const request = scoringRecognition;
  scoringRecognition = null;
  if (request) {
    request.onresult = request.onerror = request.onend = null;
    try { request.stop(); } catch {}
  }
  const button = $('voice-score-toggle');
  if (button) {
    button.textContent = 'Start listening';
    button.setAttribute('aria-pressed','false');
  }
  const status = $('voice-score-status');
  if (status) status.textContent = 'Voice scoring is off.';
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
      <h3>How to do it</h3><ol class="exercise-steps">${stepsForExercise(item).map(step=>`<li>${escape(step)}</li>`).join('')}</ol>
      <p>${escape(item.cue)}</p>${item.muscles ? `<p>Muscles · ${escape(item.muscles)}</p>` : ''}
      ${item.error ? `<p>Watch for ${escape(item.error.toLowerCase())}.</p>` : ''}
      ${item.progression ? `<p>${escape(item.progression)}</p>` : ''}
      ${item.anatomy && !item.reviewRequired ? `<a href="${readOnlyPreview?'#athlete-preview/anatomy':'#anatomy'}/${escape(item.anatomy)}">View related anatomy</a>` : ''}
      ${item.reviewRequired ? '<p class="field-help">This GRIT-specific version needs a coach demonstration before trying it.</p>' : ''}</div></div></details>`).join('');
  };
  const routeParts=location.hash.slice(1).split('/');
  const named = readOnlyPreview ? routeParts[2]||'' : routeParts[1]||'';
  if (named) {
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
  let viewpoint = 'stance';
  const stanceKey = () => $('anatomy-sport').value;
  const getStance = () => sportMovementFigures[stanceKey()]?.[movement.value] || null;
  const mapPoints = () => {
    if (viewpoint === 'front') return athleteRegions.front;
    if (viewpoint === 'back') return sportBackRegions[stanceKey()] || athleteRegions.back;
    return Object.fromEntries(list()[movement.value].roles.map(([id]) => [id,getStance()?.regions?.[id]]).filter(([,point]) => point));
  };
  const paintMap = () => {
    const targets = mapPoints();
    const pose = viewpoint === 'stance';
    $('anatomy-stance').hidden = !getStance();
    for (const view of ['stance','front','back']) $('anatomy-' + view).setAttribute('aria-pressed', String(viewpoint === view));
    const map = $('athlete-map');
    map.classList.toggle('stance-map',pose);
    const sport = $('anatomy-sport').value;
    const movementTitle=list()[movement.value].title;
    const art = viewpoint === 'front' ? './images/athlete-front' : viewpoint === 'back'
      ? './images/anatomy-' + sport + '-back'
      : './images/' + getStance().image;
    const alt = pose ? (sport==='baseball'?'Youth male baseball athlete':'Youth female softball athlete') + ' in a ' + movementTitle.toLowerCase() + ' action pose, with approximate muscle learning markers over clothing' :
      viewpoint === 'back' ? 'Illustrated youth ' + sport + ' athlete, back view with muscle learning markers over clothing' :
      (viewpoint === 'front' ? 'Front' : 'Back') + ' view of a clothed athlete';
    map.innerHTML = `<img src="${art}.webp" width="720" height="1080" alt="${alt}">
      ${Object.entries(targets).map(([id,[x,y,lx,ly]]) => {
        const labels = pose && Number.isFinite(lx);
        const dx = (lx-x)*1.5, dy = ly-y;
        const lineLength = Math.hypot(dx,dy)/1.5;
        const angle = Math.atan2(dy,dx)*180/Math.PI;
        return `${labels ? `<span class="muscle-leader" aria-hidden="true" style="--point-x:${x}%;--point-y:${y}%;--lead-width:${lineLength}%;--lead-angle:${angle}deg"></span>
          <span class="muscle-label" data-muscle="${id}" aria-hidden="true" style="--point-x:${lx}%;--point-y:${ly}%">${escape(muscleLabels[id])}</span>` : ''}
          <button type="button" class="muscle-point" aria-label="Explore ${escape(muscles[id][0])} on athlete"
            title="${escape(muscles[id][0])}" aria-pressed="${selectedMuscle === id}" data-muscle="${id}"
            style="--point-x:${x}%;--point-y:${y}%"><span aria-hidden="true">+</span></button>`;
      }).join('')}`;
  };
  const pick = (id, moveFocus = false) => {
    const data = muscles[id];
    if (!data) return;
    selectedMuscle = id;
    if (!Object.hasOwn(mapPoints(),id)) {
      viewpoint = Object.hasOwn(athleteRegions.front,id) ? 'front' : 'back';
      paintMap();
    }
    for (const target of $('view').querySelectorAll('[data-muscle][aria-pressed]')) {
      target.setAttribute('aria-pressed', String(target.dataset.muscle === id));
    }
    const item = list()[movement.value];
    const role = item.roles.find(([key]) => key === id)?.[1];
    const example = exercises.find(ex => ex.name === data[2]);
    const related = [example,...exercises.filter(ex => !ex.reviewRequired && ex.anatomy === id && ex.name !== data[2])]
      .filter(Boolean).slice(0,4);
    const [build, compensate] = muscleLoad[id];
    const [capacity, prevention] = muscleCapacity[id];
    $('muscle-info').innerHTML = `<div class="eyebrow">MUSCLE GROUP</div><h2>${escape(data[0])}</h2>
      <h3>${role ? 'Role in ' + escape(item.title.toLowerCase()) : 'What it does'}</h3><p>${escape(role || data[1])}</p>
      <section class="muscle-key"><h3>How to engage it</h3><p>${escape(muscleEngagement[id])}</p></section>
      <section class="muscle-key"><h3>What changes when it’s weak</h3><p>${escape(capacity)}</p><p>${escape(compensate)}</p>
      <p class="field-help">These are possible signs. Movement alone cannot identify which muscle is weak.</p></section>
      <h3>Strengthen it</h3><p>${escape(data[2])}. ${escape(build)}</p>
      ${related.length ? '<ul class="list muscle-drills">' + related.map(ex =>
        `<li><a href="${readOnlyPreview?'#athlete-preview/library':'#library'}/${encodeURIComponent(ex.name)}">${escape(ex.name)} →</a></li>`).join('') + '</ul>' : ''}
      <section class="muscle-risk"><h3>Injury prevention</h3><p>${escape(prevention)}</p></section>`;
    if (moveFocus) requestAnimationFrame(()=> $('muscle-info')?.scrollIntoView({block:'start',behavior:'smooth'}));
  };
  const showMovement = preferred => {
    const item = list()[movement.value];
    viewpoint = getStance() ? 'stance' : 'front';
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
    const firstFront = item.roles.find(([id]) => Object.hasOwn(athleteRegions.front,id));
    pick(Object.hasOwn(muscles,preferred) ? preferred : (firstFront || item.roles[0])[0]);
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
    if(routeParts[offset+2]&&Object.hasOwn(muscles,routeParts[offset+2])) requestAnimationFrame(()=> $('muscle-info')?.scrollIntoView({block:'start',behavior:'smooth'}));
  } else {
    const legacyMuscle=Object.hasOwn(muscles,first)?first:'';
    const legacyMovement=Object.hasOwn(sportAnatomy[$('anatomy-sport').value].movements,first)?first:'';
    const targetMuscle=legacyMuscle||routeParts[offset+1]||'';
    showSport(legacyMovement,targetMuscle);
    if(targetMuscle&&Object.hasOwn(muscles,targetMuscle)) requestAnimationFrame(()=> $('muscle-info')?.scrollIntoView({block:'start',behavior:'smooth'}));
  }
  listen('anatomy-stance','click', () => { if (getStance()) { viewpoint = 'stance'; paintMap(); } });
  listen('anatomy-front','click', () => { viewpoint = 'front'; paintMap(); });
  listen('anatomy-back','click', () => { viewpoint = 'back'; paintMap(); });
  for (const container of ['athlete-map','muscle-buttons','movement-detail']) {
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
  };
  listen('portal-athlete','change', show);
  show();
}
function bindDisplay() {
  const token = location.hash.split('/')[1] || '';
  displayRead = { token, lastRequest:0, state:null, busy:false };
  $('display-status').textContent = token ? 'Connecting to the live GRIT session…' : 'Open this display in another tab on the coach device, or pair this screen from Session Floor.';
  if (token) void pollDisplay();
  else channel?.postMessage({ request:'timer' });
  listen('fullscreen','click', () => {
    if (!document.documentElement.requestFullscreen) { $('display-status').textContent = 'Use your browser’s full screen option.'; return; }
    document.documentElement.requestFullscreen().catch(() => { $('display-status').textContent = 'Full screen is unavailable.'; });
  });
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
    const response = await fetch(url + '/rest/v1/grit_display?select=phase,feedback,ends_at,seconds,athlete_name,athlete_context,athlete_photo_url,session_title,next_session,workout_display,score_effort,score_attitude,score_resilience,score_max,score_message,session_prompt_state,session_prompts,homework_display', {
      headers:{ apikey:key, 'x-client-info':'grit-display/' + check.token }, cache:'no-store',
    });
    if (!response.ok) throw new Error('Could not connect to the coach timer.');
    const [state] = await response.json();
    if (check !== displayRead || route() !== 'display') return;
    check.state = state;
    $('display-status').textContent = state ? 'Linked to coach timer' : 'Pairing expired or ended.';
    if (state) paintClock(state);
    else { $('clock').textContent = '—'; $('display-phase').textContent = 'Waiting for timer'; $('display-feedback').textContent = ''; }
  } catch (error) {
    if (check === displayRead && route() === 'display') $('display-status').textContent = explain(error) + ' Retrying…';
  } finally { check.busy = false; }
}
channel?.addEventListener('message', ({ data }) => {
  if (route() !== 'display' && data?.request === 'timer') channel.postMessage({ ...timer, ...displayIdentity });
  else if (route() === 'display' && data && Object.hasOwn(data,'phase')) paintClock(data);
});
const views = { home, roster, program, session, library, anatomy:anatomyView, potential:potentialView, lab, portal, profile:athleteProfile, display, 'athlete-preview':athletePreview };
const bindings = { home:bindHome, roster:bindRoster, program:bindProgram, session:bindSession, library:bindLibrary,
  anatomy:bindAnatomy, lab:bindLab, portal:bindPortal, profile:bindAthleteProfile, display:bindDisplay, 'athlete-preview':bindAthletePreview };
function render() {
  stopLiveVoiceScoring();
  const page = route();
  if (page!=='portal' || isCoach()) clearAthleteLoginBackdrop();
  document.body.classList.toggle('tv', page === 'display');
  document.body.classList.toggle('landing', page === 'home');
  document.body.dataset.page = page;
  document.body.dataset.page = page;
  $('route-label').textContent = names[page].toUpperCase();
  $('account').textContent = user ? 'Sign out' : page==='home' ? 'Coach sign-in' : 'Sign in';
  $('account').hidden = page === 'athlete-preview' && !user;
  $('account').disabled = !authReady;
  const athleteFacing=isAthlete()||page==='athlete-preview';
  const navLinks=$('primary-links');
  const navToggle=document.querySelector('.nav-toggle');
  const linkRows=isCoach()&&!athleteFacing
    ? [['Home','#home'],['Athlete roster','#roster'],['Coach workout studio','#program'],['Open session floor','#session'],['Exercise library','#library'],['Anatomy','#anatomy'],['Athlete goals','#potential'],['Performance Metrics · Coming Soon','#lab'],['Family portal','#portal']]
    : page==='athlete-preview'
      ? [['Home','#athlete-preview/home'],['Profile','#athlete-preview/profile'],['Training','#athlete-preview/training'],['Progress','#athlete-preview/progress'],['Anatomy','#athlete-preview/anatomy'],['Goals','#athlete-preview/potential'],['Exercise vault','#athlete-preview/library']]
    : isAthlete()
      ? [['My profile','#profile'],['Request training','#program'],['My progress','#portal'],['Exercise library','#library'],['Anatomy','#anatomy'],['Athlete goals','#potential']]
      : user ? [['Family portal','#portal'],['Athlete profile','#profile'],['Athlete goals','#potential'],['About GRIT','#home']]
        : [['Home','#home'],['Athlete goals','#potential']];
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
  if (!user && authReady && coachLinkToken()) void openCoachPin();
}

setInterval(() => {
  if (route() === 'session') { paintClock(timer); paintSessionClock(); paintWorkoutClock(); }
  if (route() === 'display' && displayRead.token) {
    if (displayRead.state) paintClock(displayRead.state);
    void pollDisplay();
  }
}, 200);
channel?.addEventListener('message', ({ data }) => {
  if (route() !== 'display' || displayRead.token || !['rest','work'].includes(data?.phase)) return;
  displayRead.state = data;
  $('display-status').textContent = 'Linked to browser timer';
  paintClock(data);
});
setInterval(() => {
  if (route() === 'display' && !displayRead.token && displayRead.state) paintClock(displayRead.state);
}, 200);
setInterval(refreshVisibleSessions,120000);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') refreshVisibleSessions(); });
window.addEventListener('focus',refreshVisibleSessions);

window.addEventListener('hashchange', () => {
  announce();
  stopLiveVoiceScoring();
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
    const signedInCoach = isCoach();
    target.innerHTML = signedInCoach
      ? '<p>Set up or reset your PIN for this device.</p><button type="button" id="enroll-this-device">Set PIN on this device</button><p id="coach-pin-status" role="status"></p>'
      : '<p>This device needs a one-time coach sign-in. Use your coach account to set up a PIN here. No email link is required.</p><form id="coach-password-form"><label>Coach email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><label class="visibility-check"><input name="remember" type="checkbox" checked> Keep me signed in on this device</label><button>Sign in and set PIN</button><p id="coach-pin-status" role="status"></p></form>';
    listen('enroll-this-device','click',enrollCoachPin);
    formAction('coach-password-form',async data => {
      setRemember(data.remember === 'on');
      await get(db.auth.signInWithPassword({email:data.email.trim(),password:data.password}));
      const {session} = await get(db.auth.getSession());
      if (!session || session.user.app_metadata.role !== 'coach') {
        await get(db.auth.signOut({scope:'local'}));
        throw new Error('This account does not have coach access.');
      }
      const issued = await familyPinRequest({action:'issue-coach'},session.access_token);
      if (issued.state !== 'issued') throw new Error('Could not prepare a PIN for this device.');
      await openCoachPin(issued.token);
    },message => { const status = $('coach-pin-status'); if (status) status.textContent = message; });
    return;
  }
  const checked = token === safeStorage('localStorage','getItem',coachDeviceKey);
  target.textContent = 'Checking your coach link…';
  try {
    const result = await familyPinRequest({scope:'coach',action:'status',token});
    if (!dialog.open) return;
    const setup = result.state === 'setup';
    if (!setup && result.state !== 'login') {
      target.textContent = result.state === 'invalid' ? 'This coach link expired or was replaced. Generate a new link in Supabase.' :
        'The coach link could not be checked. Try again shortly.';
      return;
    }
    const field = (name,label) => `<label>${label}<input name="${name}" type="password" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]{6}" required></label>`;
    target.innerHTML = `<form id="coach-pin-form">
      ${field('pin',setup ? 'Create a six-digit PIN' : 'Six-digit PIN')}
      ${setup ? field('confirm','Confirm PIN') : ''}
      <label class="visibility-check"><input type="checkbox" name="remember" ${checked ? 'checked' : ''}> Remember this private link on this device</label>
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
    if (dialog.open) target.textContent = 'The coach link could not be checked. Try again shortly.';
  }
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
      if (!isPrivatePortalLink) history.replaceState(null,'',next.app_metadata?.role==='athlete'?'#profile':'#portal');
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
  const muscleAliases={lats:/\b(lats?|latissimus)\b/,glutes:/\b(glutes?|gluteus)\b/,quads:/\b(quads?|quadriceps)\b/,hamstrings:/\b(hamstrings?)\b/,calves:/\b(calves?|calfs?)\b/,core:/\b(core|abs|abdominals?)\b/,hipflexors:/\b(hip flexors?|iliopsoas)\b/,adductors:/\b(adductors?|inner thighs?)\b/,cuff:/\b(rotator cuff|cuff)\b/,forearms:/\b(forearms?)\b/,delts:/\b(delts?|deltoids?|shoulders?)\b/,back:/\b(back|upper back)\b/,chest:/\b(chest|pecs?|pectorals?)\b/,arms:/\b(arms?|biceps?|triceps?)\b/,serratus:/\b(serratus)\b/};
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
    announce('Workout creation is coach-led. Open Request training to send your coach a request.');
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
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js?v=65').then(() => {
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='grit-notification'&&isFamily()) void refreshFamilyNotificationFeed();
  });
}).catch(() => {});
