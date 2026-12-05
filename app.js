import { url, key } from './config.js';
import { categories, exercises, homeWorkout, makePlan, measure } from './training.js';
import { anatomy, muscles } from './anatomy.js';
import { calendarConnect } from './calendar.js';

const db = window.supabase.createClient(url, key, {
  auth: { storage: sessionStorage, flowType: 'implicit' },
  global: { fetch: (input, options) => fetch(input, { ...options, cache: 'no-store' }) },
});
const $ = (id) => document.getElementById(id);
const escape = (value = '') => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const fmt = (date) => new Intl.DateTimeFormat(undefined, { month:'short', day:'numeric', year:'numeric' }).format(new Date(date));
const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0,10);
};
const names = { home:'Command center', roster:'Athlete roster', program:'Programming', session:'Session floor',
  library:'Exercise library', anatomy:'Performance anatomy', lab:'Video Lab', portal:'Family portal', display:'Gym display' };
const route = () => {
  const name = location.hash.slice(1).split('/')[0];
  return Object.hasOwn(names, name) ? name : 'home';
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
let calendarEvents = [];
let videoUrl = '';
let recognition;
let displayRead = { token: '', lastRequest: 0, state: null };
let timer = { phase:'rest', ends_at:null, seconds:45, feedback:'none' };
const dimensions = {
  effort:'Purposeful intensity, commitment and quality of effort.',
  attitude:'Coachability, positivity, focus and engagement.',
  resilience:'Response to mistakes, fatigue and difficult work.',
};
const dimensionNames = Object.keys(dimensions);
const feedbackCopy = { none:'', effort:'Bring purpose to every rep.', focus:'Reset and refocus.', resilience:'Respond. Reset. Keep going.' };
let scoreScale = { max:100, start:50, step:5 };
const startingScores = () => Object.fromEntries(dimensionNames.map(name => [name, scoreScale.start]));
let scores = startingScores();
let scoreAthlete = '';

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('grit-timer') : null;
const isCoach = () => user?.app_metadata?.role === 'coach';
const coached = () => isCoach() ? profiles.filter(profile => profile.coach_id === user.id) : [];
const localFormat = () => new Intl.DateTimeFormat(undefined, { weekday:'long', month:'long', day:'numeric' }).format(new Date());
const options = '<option value="strength">Strength</option><option value="speed">Speed and power</option><option value="movement">Movement quality</option><option value="rotation">Rotational power</option>';
const heading = (title, text = '') => `<h1 class="page-title">${title}</h1>${text ? `<p>${text}</p>` : ''}`;
const prompt = () => user ? 'No athletes are assigned to your coach account.' : 'Sign in with a coach account to save and manage athlete records.';
const athletes = (list = coached()) => `<option value="">Choose an athlete</option>${list.map(a =>
  `<option value="${escape(a.id)}" ${selected === a.id ? 'selected' : ''}>${escape(a.display_name)}</option>`).join('')}`;
function announce(message = '') { $('notice').textContent = message; }

function home() {
  return `<section class="hero">
    <div class="eyebrow">${localFormat()}</div>
    <h1><small>WE ARE</small><span class="accent">BOLD. BUILT. BECOMING.</span></h1>
    <p>Discipline over motivation. Progress over perfection.</p>
    <div class="actions"><a class="button" href="#session">Open session floor →</a><a class="button secondary" href="#program">Build a program</a></div>
  </section>
  <div class="grid stats">
    <section class="panel"><span class="eyebrow">Athlete profiles</span><strong class="stat">${user ? profiles.length : '—'}</strong><a href="#roster">View roster</a></section>
    <section class="panel"><span class="eyebrow">Exercise library</span><strong class="stat">${exercises.length}</strong><a href="#library">Browse exercises</a></section>
    <section class="panel"><span class="eyebrow">Program blocks</span><strong class="stat">2–6</strong><span class="muted">Weeks</span></section>
  </div>
  <div class="grid">
    <section class="panel"><h2>Session preparation</h2><p>Review this week’s schedule, choose an athlete and prepare their next block.</p>
      <a class="button secondary" href="#roster">Open athlete roster</a></section>
    <section class="panel"><h2>Performance review</h2><p>Review footage at reduced speed and calculate average speed from a measured distance.</p>
      <a class="button secondary" href="#lab">Open Video Lab</a></section>
  </div>`;
}

function roster() {
  const rows = coached().map(a => `<li><button type="button" class="secondary" data-profile="${escape(a.id)}">${escape(a.display_name)}</button><small>${escape(a.sport || 'Sport unassigned')}</small></li>`).join('');
  return heading('Athlete roster') + `<div class="grid"><section class="panel"><h2>Profiles</h2>
    ${rows ? `<ul class="list">${rows}</ul>` : `<p>${prompt()}</p>`}
    ${isCoach() ? `<form id="profile-form"><h3 id="profile-title">Add athlete</h3><input type="hidden" name="id">
      <label>Display name<input maxlength="100" name="name" required></label>
      <label>Sport<input maxlength="100" name="sport"></label>
      <label>Shared training goals<textarea maxlength="1000" name="goals"></textarea></label>
      <button>Save profile</button> <button type="reset" class="secondary" id="new-profile">New profile</button></form>` : ''}
    </section>
    <section class="panel"><h2>Google Calendar</h2><p>Read the next seven days from an authorized training calendar.</p>
      ${isCoach() ? `<form id="calendar-form"><label>Google OAuth client ID<input name="client" required placeholder="…apps.googleusercontent.com"></label>
      <label>Calendar ID<input name="calendar" type="text" required placeholder="Training calendar ID"></label><button>Load schedule</button></form>
      <ul class="list" id="calendar-list">${calendarMarkup()}</ul>` : '<p>Available to signed-in coaches.</p>'}
    </section></div>`;
}
const calendarMarkup = () => calendarEvents.map((group, index) => {
  const match = coached().find(a => a.display_name.trim().toLowerCase() === group.name.toLowerCase());
  return `<li><strong>${escape(group.name)}</strong><small>${group.appointments.map(when => escape(new Date(when).toLocaleString())).join('<br>')}</small>
    ${match ? `<button type="button" class="secondary" data-calendar-athlete="${index}">Open session</button>` : ''}
    ${group.doc ? `<a href="${escape(group.doc)}" target="_blank" rel="noopener noreferrer">Open coaching document ↗</a>` : ''}</li>`;
}).join('');

const exerciseRows = (items) => `<ul class="list">${items.map(item =>
  `<li><strong>${escape(item.name)}</strong><small>${escape(item.sets)} sets · ${escape(item.reps)} · ${escape(item.rest)} s rest</small>
  ${item.cue ? `<small>${escape(item.cue)}</small>` : ''}${item.progressionNote ? `<small>${escape(item.progressionNote)}</small>` : ''}</li>`
).join('')}</ul>`;
const planRows = (items) => {
  const next = items.findIndex(item => item.scheduled_on >= today());
  const open = next < 0 ? items.length - 1 : next;
  return items.map((item, index) => `<details name="assigned-sessions" ${index === open ? 'open' : ''}><summary>${escape(item.scheduled_on)} · ${escape(item.title)}</summary>${exerciseRows(Array.isArray(item.exercises) ? item.exercises : [])}</details>`).join('');
};
function program() {
  return heading('Programming', 'Build an editable training block, or generate a bodyweight workout for home.') + `
  <div class="grid"><section class="panel"><h2>Training block</h2><form id="plan-form">
    <label>Athlete<select id="plan-athlete" name="athlete">${athletes()}</select></label>
    <p id="training-goal"></p>
    <label>Training focus<select name="focus">${options}</select></label>
    <label>First session<input name="start" type="date" required value="${today()}"></label>
    <label>Weeks<select name="weeks">${[2,3,4,5,6].map(n => `<option>${n}</option>`).join('')}</select></label>
    <label>Sessions per week<select name="frequency"><option>1</option><option selected>2</option><option>3</option></select></label>
    <div class="program-fields">
      <label>Sport<select name="sport"><option>Diamond sports</option><option>Football</option><option>Multi-sport</option></select></label>
      <label>Position or event<input name="position" maxlength="80" placeholder="Catcher, outfield, 100 m"></label>
      <label>Age<input name="age" type="number" min="11" max="17" value="14" required></label>
      <label>Training experience<select name="experience"><option value="new">New</option><option value="trained">Trained</option></select></label>
      <label>Where to develop<input name="development" maxlength="120" placeholder="Rotation, single-leg strength, acceleration"></label>
      <label>Equipment<select name="equipment"><option value="gym">Full gym</option><option value="medball">Medicine ball and bodyweight</option><option value="bodyweight">Bodyweight only</option></select></label>
      <label>Location<select name="location"><option value="gym">Gym</option><option value="field">Field or track</option><option value="home">Home</option></select></label>
      <label>Intensity<select name="intensity"><option value="low">Technique / low</option><option value="moderate" selected>Moderate</option></select></label>
      <label>Existing workload<select name="workload"><option value="normal">Normal</option><option value="high">High</option></select></label>
      <label>Recovery<select name="recovery"><option value="normal">Typical</option><option value="low">Poor</option></select></label>
      <label>Target sets<input type="number" min="1" max="5" name="sets" value="3" required></label>
      <label>Strength reps<input type="number" min="1" max="20" name="reps" value="8" required></label>
      <label>Speed / power reps<input type="number" min="1" max="10" name="speedReps" value="3" required></label>
    </div>
    <button>Generate block</button>
  </form></section>
  <section class="panel"><h2>At-home workout</h2><form id="home-form">
    <p>Follow coach-assigned training first. Add home work only on a day your coach has cleared.</p>
    <label>Training focus<select name="focus">${options}</select></label>
    <label>Recovery and workload<select name="readiness"><option value="low">Heavy training, low recovery, or unsure</option><option value="ready">Recovered and cleared for additional training</option></select></label>
    <label>Movements your coach has taught and cleared<select name="cleared" multiple size="5">${exercises.filter(item => item.home).map(item =>
      `<option>${escape(item.name)}</option>`).join('')}</select></label>
    <button>Generate workout</button></form>
    <div id="home-result"></div></section></div>
  <section class="panel"><div class="row"><h2>Block preview</h2><button id="publish-plan" ${isCoach() && preview.length && planOwner ? '' : 'disabled'}>Assign block</button></div>
  <p id="plan-for">${planOwner ? 'Assign to ' + escape(coached().find(a => a.id === planOwner)?.display_name || '') : 'Select an athlete before generating a block to enable assignment.'}</p>
  <div id="plan-preview">${preview.length ? editablePlan() : '<p>Generate a block to review and adjust the sessions here.</p>'}</div></section>`;
}
function editablePlan() {
  return preview.map((item, index) => `<details>
    <summary>${escape(item.scheduled_on)} · ${escape(item.title)}</summary>
    <label>Session date<input data-period="${index}" data-field="scheduled_on" type="date" value="${escape(item.scheduled_on)}"></label>
    <label>Session title<input data-period="${index}" data-field="title" maxlength="120" value="${escape(item.title)}"></label>
    ${item.exercises.map((ex, step) => `<label>${escape(ex.name)} · prescription
      <input data-period="${index}" data-step="${step}" maxlength="80" value="${escape(ex.reps)}">
      <small>${ex.sets} sets · ${ex.rest} s rest · ${escape(ex.cue)}</small></label>`).join('')}
  </details>`).join('');
}
function session() {
  return heading('Session floor') + `<div class="grid">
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
    <div id="grit-scores"></div>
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
  <div class="grid"><section class="panel"><h2>Training schedule</h2><div id="session-plans"></div></section>
  <section class="panel"><h2>Recent sessions</h2><div id="session-logs"></div></section></div>`;
}

function library() {
  return heading('Exercise library', 'Browse 150 movements by training category and equipment.') + `
    <section class="panel"><div class="grid"><label>Search exercises<input id="search" type="search" placeholder="Search movements"></label>
    <label>Category<select id="category"><option value="">All categories</option>${categories.map(cat => `<option>${cat}</option>`).join('')}</select></label>
    <label>Equipment<select id="equipment"><option value="">All exercises</option><option value="home">Home suitable</option></select></label></div>
    <p id="exercise-count" role="status"></p><div id="exercise-list"></div></section>`;
}

function anatomyView() {
  return heading('Performance anatomy') + `<div class="grid anatomy"><section class="panel">
    <div class="row"><h2>Muscle map</h2><div class="actions"><button id="front" aria-pressed="true" class="secondary">Front</button><button id="back" aria-pressed="false" class="secondary">Back</button></div></div>
    <div id="map">${anatomy()}</div></section>
    <section class="panel" id="muscle-info" aria-live="polite"><h2>Explore a muscle group</h2><p>Select a highlighted area for its role in training and an exercise example.</p></section></div>`;
}
function lab() {
  return heading('Video Lab') + `<div class="grid"><section class="panel"><h2>Slow-motion review</h2>
    <label>Open a local video<input id="clip" type="file" accept="video/*"></label>
    <video id="video" controls playsinline preload="metadata"></video>
    <label>Playback speed<select id="rate"><option value="0.25">¼×</option><option value="0.5" selected>½×</option><option value="1">1×</option></select></label>
    <div class="actions"><button id="frame-back" class="secondary">−1 frame</button><button id="frame-forward" class="secondary">+1 frame</button></div>
    <p>Frame steps use the recording rate below. Footage stays on this device.</p></section>
    <section class="panel"><h2>Performance measurement</h2><p>Enter the recording’s original frame rate, the number of elapsed frames and distance measured in the same plane as the movement.</p>
    <form id="measure-form">
    <label>Performance test<select name="kind"><option value="speed">Video average speed</option><option value="vertical">Vertical jump (measured rise)</option>
      <option value="swing">Swing segment average speed</option><option value="medball">Medicine ball average speed</option>
      <option value="hip">Hip thrust bar average speed</option><option value="first">First-step segment average speed</option>
      <option value="leg">Leg-drive footage review</option></select></label>
    <label>Original recording FPS<input id="fps" name="fps" type="number" min=".01" step="any" required value="240"></label>
    <label>Elapsed frames<input name="frames" type="number" min="1" step="1" required></label>
    <label>Travel in inches<input name="distance" type="number" min=".001" step="any" required></label>
    <button id="calculate">Calculate average speed</button><output id="result" aria-live="polite"></output></form>
    ${coached().length ? `<form id="metric-form"><label>Athlete<select name="athlete" required>${athletes()}</select></label>
    <label>Test name<input name="test" value="Video average speed" maxlength="100" required></label>
    <button id="save-metric" disabled>Save measurement</button></form>` : ''}</section></div>`;
}
function portal() {
  return heading('Family portal', 'View training and performance measurements for profiles linked to your account.') + `
    <section class="panel">${profiles.length ? `<label>Athlete<select id="portal-athlete">${athletes(profiles)}</select></label>` :
    `<p>${user ? 'There are no athlete profiles linked to this account.' : 'Sign in with an invited athlete or family account.'}</p>
    ${user ? '' : '<button id="portal-login">Sign in</button>'}`}</section>
    <div class="grid"><section class="panel"><h2>Assigned training</h2><div id="portal-plans"></div></section>
    <section class="panel"><h2>Performance measurements</h2><div id="portal-metrics"></div></section>
    <section class="panel"><h2>GRIT progress</h2><div id="portal-scores"></div></section></div>`;
}
function display() {
  return `<section class="hero"><div class="eyebrow">THE GRIT ATHLETE TRAINING PROGRAM</div>
    <h1><small>WE ARE</small><span class="accent">BOLD. BUILT. BECOMING.</span></h1>
    <div id="display-phase" class="eyebrow">Waiting for timer</div><div class="clock" id="clock">—</div>
    <h2 id="display-feedback"></h2><p id="display-status"></p></section>
    <div class="actions"><button id="fullscreen" class="secondary">Full screen</button><a class="button secondary" href="#home">Return to GRIT</a></div>`;
}

const formData = form => Object.fromEntries(new FormData(form));
function listen(id, event, handler) { $(id)?.addEventListener(event, handler); }
function formAction(id, handler, status = announce) {
  listen(id, 'submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = event.submitter || form.querySelector('button[type=submit],button:not([type])');
    if (button?.disabled) return;
    if (button) button.disabled = true;
    const account = user?.id;
    try { await handler(formData(form), form); }
    catch (error) { if (account === user?.id) status(explain(error)); }
    finally { if (button && !button.dataset.locked) button.disabled = false; }
  });
}
async function reloadProfiles() {
  const account = user?.id;
  const result = account ? await get(db.from('grit_athletes').select('id,display_name,sport,goals,coach_id').order('display_name').limit(1000)) : [];
  if (account === user?.id) profiles = result;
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
    <small>${dimensionNames.map(name => name[0].toUpperCase() + name.slice(1) + ' ' + item[name]).join(' · ')}</small>
    ${change ? `<small>${escape(change.slice(3))}</small>` : ''}${note ? `<small>${escape(note)}</small>` : ''}</li>`;
  });
  return rows.length ? `<ul class="list">${rows.join('')}</ul>` : '<p>No scores recorded.</p>';
}
async function showAthlete(id, mode) {
  const target = $(mode + '-plans');
  const side = $(mode + (mode === 'session' ? '-logs' : '-metrics'));
  const progress = $('portal-scores');
  if (!target || !side) return;
  const placeholder = id ? 'Loading…' : 'Choose an athlete.';
  target.textContent = side.textContent = placeholder;
  if (progress) progress.textContent = placeholder;
  if (!id) return;
  const scoring = db.from('grit_session_logs').select(scoreColumns).eq('athlete_id', id).order('logged_at', { ascending:false }).limit(20);
  const other = mode === 'session'
    ? db.from('grit_coach_notes').select('session_id,body').eq('athlete_id', id).not('session_id','is',null).order('created_at',{ascending:false}).limit(25)
    : db.from('grit_metrics').select('test,value,unit,measured_at').eq('athlete_id', id).order('measured_at', { ascending:false }).limit(30);
  try {
    const [plans, records, extras] = await Promise.all([readSchedule(id), get(scoring), get(other)]);
    if (!target.isConnected || $(mode === 'session' ? 'score-athlete' : 'portal-athlete')?.value !== id) return;
    target.innerHTML = plans.length ? planRows(plans) : '<p>No sessions assigned.</p>';
    if (mode === 'session') { side.innerHTML = scoreHistory(records, extras); return; }
    progress.innerHTML = scoreHistory(records);
    const rows = extras.map(item => `<li><strong>${escape(item.test)}</strong><small>${escape(item.value)} ${escape(item.unit)} · ${fmt(item.measured_at)}</small></li>`);
    side.innerHTML = rows.length ? `<ul class="list">${rows.join('')}</ul>` : '<p>No results recorded.</p>';
  } catch (error) { if (target.isConnected) target.textContent = side.textContent = explain(error); }
}
function bindRoster() {
  const coach = user?.id;
  formAction('profile-form', async (data, form) => {
    const display_name = data.name.trim();
    if (!display_name) throw new Error('Enter a display name.');
    const values = { display_name, sport: data.sport.trim(), goals: data.goals.trim() };
    if (data.id) await get(db.from('grit_athletes').update(values).eq('id', data.id).select('id').single());
    else await get(db.from('grit_athletes').insert({ ...values, coach_id: coach }).select('id').single());
    await reloadProfiles();
    if (coach === user?.id && form.isConnected) { render(); announce('Athlete profile saved.'); }
  });
  $('view').querySelectorAll('[data-profile]').forEach(button => button.addEventListener('click', () => {
    const item = coached().find(a => a.id === button.dataset.profile);
    const fields = $('profile-form').elements;
    selected = item.id;
    fields.id.value = item.id;
    fields.name.value = item.display_name;
    fields.sport.value = item.sport || '';
    fields.goals.value = item.goals || '';
    $('profile-title').textContent = 'Edit athlete';
    fields.name.focus();
  }));
  listen('new-profile', 'click', () => { $('profile-form').elements.id.value = ''; $('profile-title').textContent = 'Add athlete'; });
  listen('calendar-list', 'click', event => {
    const index = event.target.dataset.calendarAthlete;
    if (index == null) return;
    const group = calendarEvents[Number(index)];
    const match = coached().find(a => a.display_name.trim().toLowerCase() === group?.name.toLowerCase());
    if (match) { selected = match.id; location.hash = '#session'; }
  });
  formAction('calendar-form', async (data, form) => {
    if (!data.client.trim().endsWith('.apps.googleusercontent.com')) throw new Error('Enter a Google web OAuth client ID.');
    const events = await calendarConnect(data.client.trim(), data.calendar.trim());
    if (coach !== user?.id || !form.isConnected) return;
    calendarEvents = events;
    $('calendar-list').innerHTML = calendarMarkup();
    announce(events.length ? 'Calendar schedule loaded.' : 'No events in the next seven days.');
  });
}
function bindProgram() {
  const showGoal = () => {
    selected = $('plan-athlete').value;
    const goal = coached().find(a => a.id === selected)?.goals;
    $('training-goal').textContent = goal ? 'Athlete goals · ' + goal : '';
  };
  showGoal();
  listen('plan-athlete', 'change', showGoal);
  formAction('plan-form', data => {
    const goal = coached().find(item => item.id === data.athlete)?.goals || '';
    preview = makePlan({ ...data, weeks:+data.weeks, frequency:+data.frequency, age:+data.age, sets:+data.sets,
      reps:+data.reps, speedReps:+data.speedReps, development:data.development || goal });
    planOwner = data.athlete;
    $('plan-preview').innerHTML = editablePlan();
    $('publish-plan').disabled = !isCoach() || !planOwner;
    $('plan-for').textContent = planOwner ? 'Assign to ' + coached().find(a => a.id === planOwner)?.display_name :
      'Select an athlete before generating a block to enable assignment.';
    announce(preview.length + ' sessions generated.');
  });
  listen('plan-preview', 'input', event => {
    const input = event.target;
    const item = preview[Number(input.dataset.period)];
    if (!item) return;
    if (input.dataset.field) {
      item[input.dataset.field] = input.value;
      input.closest('details').querySelector('summary').textContent = item.scheduled_on + ' · ' + item.title;
    } else if (input.dataset.step) item.exercises[Number(input.dataset.step)].reps = input.value;
  });
  listen('publish-plan', 'click', async event => {
    const button = event.currentTarget;
    if (!isCoach() || !planOwner || !preview.length) return;
    if (preview.some(item => !item.scheduled_on || !item.title.trim() || item.exercises.some(step => !step.reps.trim()))) {
      announce('Complete each date, session title and exercise prescription.'); return;
    }
    button.disabled = true;
    const owner = planOwner;
    // Keep the same IDs for a retry if the network drops during assignment.
    const rows = preview.map(item => ({
      ...item, id: item.id ||= crypto.randomUUID(), athlete_id: owner,
    }));
    try {
      await get(db.from('grit_training').upsert(rows, { onConflict:'id' }));
      if (button.isConnected) {
        preview = []; planOwner = ''; render(); announce('Training block assigned.');
      }
    } catch (error) { if (button.isConnected) { button.disabled = false; announce(explain(error)); } }
  });
  formAction('home-form', (data, form) => {
    $('home-result').textContent = '';
    $('home-result').innerHTML = exerciseRows(homeWorkout(data.focus, new FormData(form).getAll('cleared'), data.readiness));
    announce();
  });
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
}
let writes = Promise.resolve();
function syncTimer() {
  paintClock(timer);
  channel?.postMessage(timer);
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
function bindSession() {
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
      const row = await get(db.from('grit_display').insert({ coach_id:coach, ...timer }).select('token').single());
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
  const scoreBox = $('grit-scores');
  if (scoreAthlete !== $('score-athlete').value) { scoreAthlete = $('score-athlete').value; scores = startingScores(); }
  scoreBox.innerHTML = dimensionNames.map(name => `<div class="score-item"><div>
    <strong>${name[0].toUpperCase() + name.slice(1)}</strong><small>${dimensions[name]}</small></div>
    <div class="actions"><button class="secondary" type="button" data-dimension="${name}" data-direction="-1" aria-label="Decrease ${name}">−</button>
    <output id="score-${name}"></output><button class="secondary" type="button" data-dimension="${name}" data-direction="1" aria-label="Increase ${name}">+</button></div>
    </div>`).join('') + '<output id="grit-total" aria-live="polite"></output>';
  const paintScores = () => {
    dimensionNames.forEach(name => { $('score-' + name).textContent = scores[name]; });
    $('grit-total').textContent = 'GRIT ' + totalOf(scores) + ' / ' + scoreScale.max * 3;
  };
  paintScores();
  listen('grit-scores','click', event => {
    const { dimension, direction } = event.target.dataset;
    if (!Object.hasOwn(dimensions, dimension)) return;
    scores[dimension] = Math.max(0, Math.min(scoreScale.max, scores[dimension] + Number(direction) * scoreScale.step));
    recordId = undefined;
    paintScores();
  });
  listen('scale-apply','click', () => {
    const max = Number($('scale-max').value);
    const start = Number($('scale-start').value);
    const step = Number($('scale-step').value);
    if (![max,start,step].every(Number.isInteger) || max < 1 || max > 1000 || start < 0 ||
        start > max || step < 1 || step > max) return announce('Use a maximum of 1–1000 and a start and step within that scale.');
    scoreScale = { max,start,step };
    scores = startingScores(); recordId = undefined; paintScores();
    announce('Scoring scale applied to the next saved session.');
  });
  listen('score-athlete','change', () => {
    selected = $('score-athlete').value;
    scoreAthlete = selected;
    scores = startingScores(); recordId = undefined; $('notes').value = ''; paintScores();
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
        scores = startingScores(); paintScores(); recordId = undefined; form.elements.notes.value = '';
        await showAthlete(data.athlete, 'session');
      }
      announce('GRIT scores and coach notes saved.');
    }
  });
  listen('dictate','click', () => {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) return announce('Dictation is unavailable in this browser. You can still type notes.');
    if (recognition) { recognition.stop(); return; }
    const request = new Speech();
    // Fail closed where the browser cannot guarantee on-device transcription.
    if (!('processLocally' in request)) return announce('On-device dictation is unavailable in this browser. You can still type notes.');
    request.processLocally = true;
    request.lang = 'en-US';
    const field = $('notes');
    request.onresult = event => {
      if (field.isConnected) {
        field.value = (field.value + ' ' + event.results[0][0].transcript).trim().slice(0,4000);
        field.dispatchEvent(new Event('input'));
      }
    };
    request.onerror = () => announce('On-device dictation could not start. Check microphone permissions and the browser language pack.');
    request.onend = () => { recognition = null; if ($('dictate')) $('dictate').textContent = 'Dictate'; };
    try { request.start(); recognition = request; $('dictate').textContent = 'Stop dictation'; }
    catch (error) { announce(explain(error)); }
  });
}
function bindLibrary() {
  const filter = () => {
    const query = $('search').value.trim().toLowerCase();
    const category = $('category').value;
    const home = $('equipment').value === 'home';
    const list = exercises.filter(item => (!home || item.home) &&
      (!category || item.category === category) && item.name.toLowerCase().includes(query));
    $('exercise-count').textContent = list.length + ' of ' + exercises.length + ' movements';
    $('exercise-list').innerHTML = list.map(item => `<details><summary>${escape(item.name)}</summary>
      <p>${escape(item.equipment)} · ${escape(item.sport)} · ${escape(item.level)}</p>
      <p>${escape(item.cue)}</p><p>Muscles · ${escape(item.muscles)}</p>
      <p>Watch for ${escape(item.error.toLowerCase())}.</p><p>${escape(item.progression)}</p>
      <a href="#anatomy/${escape(item.anatomy)}">View related anatomy</a></details>`).join('');
  };
  listen('search','input',filter);
  listen('category','change',filter);
  listen('equipment','change',filter);
  filter();
}
function bindAnatomy() {
  const pick = target => {
    const data = muscles[target.dataset.muscle];
    if (!data) return;
    $('map').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    target.setAttribute('aria-pressed','true');
    $('muscle-info').innerHTML = `<h2>${escape(data[0])}</h2><p>${escape(data[1])}</p><strong>Training example</strong><p>${escape(data[2])}</p>`;
  };
  const switchView = back => {
    $('front').setAttribute('aria-pressed', String(!back));
    $('back').setAttribute('aria-pressed', String(back));
    $('map').innerHTML = anatomy(back);
  };
  const initial = location.hash.split('/')[1];
  if (Object.hasOwn(muscles, initial)) {
    if (['back','glutes','hamstrings'].includes(initial)) switchView(true);
    const target = $('map').querySelector('[data-muscle="' + initial + '"]');
    if (target) pick(target);
  }
  listen('front','click', () => switchView(false));
  listen('back','click', () => switchView(true));
  listen('map','click', event => { const hit = event.target.closest('[data-muscle]'); if (hit) pick(hit); });
  listen('map','keydown', event => {
    const hit = event.target.closest('[data-muscle]');
    if (hit && ['Enter',' '].includes(event.key)) { event.preventDefault(); pick(hit); }
  });
}
function bindLab() {
  const video = $('video');
  const measurementLabels = { speed:'Video average speed', vertical:'Vertical jump', swing:'Swing segment average speed',
    medball:'Medicine ball average speed', hip:'Hip thrust bar average speed', first:'First-step segment average speed' };
  let calculation;
  listen('clip','change', () => {
    video.removeAttribute('src');
    video.load();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const file = $('clip').files[0];
    if (file) { video.src = videoUrl = URL.createObjectURL(file); video.playbackRate = Number($('rate').value); }
  });
  listen('video','loadedmetadata', () => { video.playbackRate = Number($('rate').value); });
  listen('video','error', () => announce('This browser could not read the video format.'));
  listen('rate','change', () => { video.playbackRate = Number($('rate').value); });
  const step = direction => {
    const fps = Number($('fps').value);
    if (video.readyState < 1 || !Number.isFinite(fps) || fps <= 0) return announce('Open a video and enter its original frame rate.');
    video.pause();
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + direction / fps));
  };
  listen('frame-back','click', () => step(-1));
  listen('frame-forward','click', () => step(1));
  listen('measure-form','input', () => {
    calculation = null;
    $('result').textContent = '';
    if ($('save-metric')) $('save-metric').disabled = true;
  });
  listen('measure-form','change', event => {
    if (event.target.name !== 'kind') return;
    const kind = event.target.value;
    $('calculate').disabled = kind === 'leg';
    $('calculate').textContent = kind === 'vertical' ? 'Calculate jump height' : 'Calculate average speed';
    $('measure-form').elements.frames.required = kind !== 'vertical';
    $('measure-form').elements.fps.required = kind !== 'vertical';
    if ($('metric-form')) $('metric-form').elements.test.value = measurementLabels[kind] || '';
    if (kind === 'leg') $('result').textContent = 'Review stance, push-off and first contact using playback and frame steps.';
  });
  formAction('measure-form', data => {
    if (data.kind === 'leg') return;
    if (data.kind === 'vertical') {
      const inches = Number(data.distance);
      if (!Number.isFinite(inches) || inches <= 0) throw new Error('Enter the measured vertical rise in inches.');
      calculation = { result:{ value:inches, unit:'in' }, method:'Measured vertical rise' };
      $('result').textContent = inches.toFixed(2) + ' in';
      if ($('save-metric')) { delete $('save-metric').dataset.locked; $('save-metric').disabled = false; }
      return;
    }
    const result = measure(+data.fps, +data.frames, +data.distance);
    calculation = { result:{ value:result.speed, unit:'m/s' },
      method:'Manual video distance and frame count (' + [data.fps, data.frames, data.distance].join(', ') + ')' };
    $('result').textContent = result.seconds.toFixed(3) + ' s · ' + result.speed.toFixed(2) + ' m/s';
    if ($('save-metric')) { delete $('save-metric').dataset.locked; $('save-metric').disabled = false; }
  });
  let measurementId;
  listen('measure-form','input', () => { measurementId = undefined; });
  formAction('metric-form', async (data, form) => {
    if (!calculation || !data.test.trim()) throw new Error('Calculate a measurement and enter a test name first.');
    const { result, method } = calculation;
    measurementId ||= crypto.randomUUID();
    await get(db.from('grit_metrics').upsert({ id:measurementId, athlete_id:data.athlete, test:data.test.trim(),
      value:result.value, unit:result.unit, method }, { onConflict:'id', ignoreDuplicates:true }));
    if (form.isConnected) {
      calculation = null; measurementId = undefined; $('result').textContent = 'Measurement saved.';
      $('save-metric').dataset.locked = 'true';
    }
  });
}
function bindPortal() {
  listen('portal-login','click', () => $('login').showModal());
  const show = () => { selected = $('portal-athlete')?.value || ''; showAthlete(selected, 'portal'); };
  listen('portal-athlete','change', show);
  show();
}
function bindDisplay() {
  const token = location.hash.split('/')[1] || '';
  displayRead = { token, lastRequest:0, state:null, busy:false };
  $('display-status').textContent = token ? 'Connecting to coach timer…' : 'Waiting for a timer in another tab of this browser.';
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
    const response = await fetch(url + '/rest/v1/grit_display?select=phase,feedback,ends_at,seconds', {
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
  if (route() !== 'display' && data?.request === 'timer') channel.postMessage(timer);
});
const views = { home, roster, program, session, library, anatomy:anatomyView, lab, portal, display };
const bindings = { roster:bindRoster, program:bindProgram, session:bindSession, library:bindLibrary,
  anatomy:bindAnatomy, lab:bindLab, portal:bindPortal, display:bindDisplay };
function render() {
  const page = route();
  document.body.classList.toggle('tv', page === 'display');
  $('route-label').textContent = names[page].toUpperCase();
  $('account').textContent = user ? 'Sign out' : 'Sign in';
  $('account').disabled = !authReady;
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#' + page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  $('view').innerHTML = views[page]();
  bindings[page]?.();
}

setInterval(() => {
  if (route() === 'session') paintClock(timer);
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

window.addEventListener('hashchange', () => {
  announce();
  if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
  recognition?.abort();
  render();
});
const authStatus = message => { $('auth-status').textContent = message; };
listen('account','click', async () => {
  if (!user) { authStatus(''); $('login').showModal(); return; }
  $('account').disabled = true;
  try { await get(db.auth.signOut({ scope:'local' })); }
  catch (error) { announce(explain(error)); $('account').disabled = false; }
});
listen('close-login','click', () => $('login').close());
formAction('auth-form', async data => {
  authStatus('Signing in…');
  await get(db.auth.signInWithPassword({ email:data.email.trim(), password:data.password }));
  $('login').close(); $('auth-form').reset(); authStatus('');
}, authStatus);
listen('otp','click', async event => {
  const field = $('auth-form').elements.email;
  if (!field.reportValidity()) return;
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await get(db.auth.signInWithOtp({ email:field.value.trim(), options:{
      shouldCreateUser:false, emailRedirectTo:new URL('./',location.href).href,
    } }));
    authStatus('Check your email for a PIN or sign-in link.');
  } catch (error) {
    authStatus(error?.status === 429 ? 'Try again after the email cooldown.' : 'Email could not be sent. Check your invited account or contact GRIT.');
  } finally { button.disabled = false; }
});
listen('verify','click', async event => {
  const fields = $('auth-form').elements;
  if (!fields.email.reportValidity() || !/^[0-9]{6,10}$/.test(fields.token.value.trim())) return authStatus('Enter the PIN from your email.');
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await get(db.auth.verifyOtp({ email:fields.email.value.trim(), token:fields.token.value.trim(), type:'email' }));
    $('login').close(); $('auth-form').reset(); authStatus('');
  } catch { authStatus('The PIN could not be verified. Check the code or request a new one.'); }
  finally { button.disabled = false; }
});

let accessGeneration = 0;
db.auth.onAuthStateChange((event, session) => {
  setTimeout(async () => {
    const next = session?.user || null;
    if (authReady && next?.id === user?.id && next?.app_metadata?.role === user?.app_metadata?.role) return;
    const generation = ++accessGeneration;
    user = next;
    profiles = []; selected = ''; pairing = ''; calendarEvents = []; preview = []; planOwner = ''; scores = startingScores();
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
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
