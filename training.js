import { coachExercises } from './coach-exercises.js?v=7';

const groups = [
  {
    category:'Rotational power', anatomy:'core', muscles:'Obliques · glutes · upper back',
    cue:'Turn through the hips and upper back. Reset between reps.',
    error:'Forcing rotation through the lower back', progression:'Rehearse unloaded, then add speed or a light implement.',
    drills:'Standing hip turn|Half-kneeling rotation|Split-stance hip turn|Pivot and stick|Stride and rotate|Step-behind turn|Rotational shadow swing|Bowler step and turn|Side toss|Step-behind side toss|Split-stance scoop toss|Shuffle scoop toss|Half-kneeling side toss|Seated side toss|Rotational shot-put throw|Countermovement side throw|Cross-step rotational throw|Hip-to-shoulder separation throw|Rotational wall rebound|Low-to-high medicine ball toss|High-to-low rotational slam|Landmine rotation|Landmine clean to press|Cable rotation|Cable lift',
    gear:'0:8:Bodyweight|8:21:Medicine ball and suitable wall or throwing area|21:23:Landmine|23:25:Cable',
  },
  {
    category:'Single-leg strength', anatomy:'quads', muscles:'Quads · glutes · calves',
    cue:'Keep the working foot stable and lower under control.',
    error:'Knee collapsing inward or pushing off the trailing foot', progression:'Use support and a shorter range, then add range or load.',
    drills:'Supported split squat|Split squat|Reverse lunge|Forward lunge|Lateral lunge|Walking lunge|Curtsy step-back|Single-leg sit-to-stand|Skater squat to box|Low step-up|Lateral step-up|Lateral step-down|Single-leg calf raise|Single-leg glute bridge|Single-leg hinge reach|Rear-foot-elevated split squat|Dumbbell reverse lunge|Front-rack split squat|Goblet lateral lunge|Dumbbell step-up|Single-leg Romanian deadlift|Kickstand Romanian deadlift|Single-leg leg press|Assisted pistol squat|Single-leg slider curl',
    gear:'0:7:Bodyweight|7:12:Stable box or step|12:15:Bodyweight|15:16:Stable bench|16:22:Dumbbell or kettlebell|22:23:Leg press|23:24:Secure hand support|24:25:Sliders',
  },
  {
    category:'Speed and agility', anatomy:'calves', muscles:'Calves · glutes · hamstrings',
    cue:'Drive with intent and recover fully enough to repeat your best technique.',
    error:'Reaching ahead of the hips or drifting through the cut', progression:'Start with a planned path at low speed, then add speed or a reaction.',
    drills:'Wall march|Wall switch|A-march|A-skip|Ankling|Falling start|Two-point start|Three-point start|First-step acceleration|10-yard acceleration|20-yard acceleration|Build-up sprint|Flying 10|Lateral shuffle|Crossover run|Carioca|Backpedal to sprint|Deceleration stick|Shuffle to stick|45-degree cut|90-degree cut|180-degree turn|5-10-5 shuttle|Mirror shuffle|Resisted sled march',
    gear:'0:2:Wall|2:13:Clear running lane|13:22:Clear movement area|22:23:Cones and clear lane|23:24:Partner and clear area|24:25:Sled and clear lane',
  },
  {
    category:'Core and stability', anatomy:'core', muscles:'Abdominals · obliques · glutes',
    cue:'Keep the ribs over the pelvis and breathe without losing position.',
    error:'Holding the breath or arching the lower back', progression:'Shorten the lever or reduce the hold, then add reach, time or resistance.',
    drills:'Dead bug|Heel tap|Bird dog|Forearm plank|Side plank|Side plank from knees|Hollow hold|Bear hover|Bear crawl|Contralateral reach|Side plank with reach|Tall-kneeling brace|Half-kneeling balance|Single-leg balance|Single-leg balance with reach|Shoulder tap plank|Long-lever bridge|Stability ball rollout|Ab-wheel rollout|Pallof press|Pallof step-out|Cable chop|Suitcase carry|Farmer carry|Offset front-rack carry',
    gear:'0:17:Bodyweight|17:18:Stability ball|18:19:Ab wheel|19:22:Band or cable|22:25:Dumbbell or kettlebell',
  },
  {
    category:'Upper-body strength', anatomy:'chest', muscles:'Chest · shoulders · upper back · arms',
    cue:'Use a controlled range and keep the rib cage stable.',
    error:'Shrugging, flaring the ribs or losing wrist position', progression:'Practice a lighter variation with control before adding load.',
    drills:'Push-up|Knee push-up|Incline push-up|Close-grip push-up|Scapular push-up|Prone W raise|Prone Y raise|Prone T raise|Prone swimmer|Band row|Band pull-apart|Dumbbell bench press|Barbell bench press|Incline dumbbell press|Dumbbell floor press|Single-arm floor press|Half-kneeling landmine press|Dumbbell overhead press|One-arm dumbbell row|Chest-supported dumbbell row|Barbell bent-over row|Seated cable row|Face pull|Lat pulldown|Chin-up',
    gear:'0:2:Bodyweight|2:3:Secure raised surface|3:9:Bodyweight|9:11:Band|11:12:Dumbbells and bench|12:13:Barbell and bench|13:14:Dumbbells and bench|14:16:Dumbbells|16:17:Landmine|17:20:Dumbbells|20:21:Barbell|21:24:Cable|24:25:Pull-up bar',
  },
  {
    category:'Sport-specific athleticism', anatomy:'glutes', muscles:'Glutes · quads · hamstrings · calves',
    cue:'Control takeoff, foot placement and the first contact after landing.',
    error:'Adding speed before the landing or stance is stable', progression:'Master a slow rehearsal or low landing before reactive work.',
    drills:'Athletic stance reset|Fielding ready-position shift|Infield approach and funnel|Outfield drop step|Outfield angle break|Base-steal first step|Base-running turn drill|Catcher stance rise|Catcher lateral block footwork|Pitcher stride and brace|Hitter stride and hold|Hitter load and launch rehearsal|Quarterback drop without ball|Receiver release footwork|Sprint start stance rehearsal|Snap-down|Pogo hop|Squat jump|Broad jump and stick|Lateral bound and stick|Single-leg hop and stick|Box jump|Low drop landing|Low hurdle hop|Wall-supported sprint lean',
    gear:'0:21:Bodyweight|21:23:Stable plyometric box|23:24:Low hurdles and clear landing zone|24:25:Wall',
  },
];

export const categories = groups.map(group => group.category);
const stockExercises = groups.flatMap(group => group.drills.split('|').map((name, index) => {
  const equipment = group.gear.split('|').map(segment => segment.split(':'))
    .find(([from, to]) => index >= +from && index < +to)[2];
  const sport = /catcher|infield|outfield|base-|pitcher|hitter|swing/.test(name.toLowerCase()) ? 'Diamond sports'
    : /quarterback|receiver/.test(name.toLowerCase()) ? 'Football' : 'Multi-sport';
  const home = equipment === 'Bodyweight' && !/jump|hop|angle break|base-|outfield|bound|block/.test(name.toLowerCase());
  return { name, category:group.category, cue:group.cue, muscles:group.muscles, anatomy:group.anatomy, equipment,
    sport, error:group.error, progression:group.progression, home,
    level: index < 8 ? 'Foundation' : 'Coach assessment',
  };
}));

export const addedCore = [
  ['Supine heel slide', 'Exhale and slide one heel away without letting the ribs lift.', 'reps'],
  ['Wall press march', 'Press palms into a wall, then alternate slow knee lifts without arching.', 'reps'],
  ['Kneeling side brace', 'Support yourself on one hand and both knees. Lift the free arm without letting your hips twist.', 'hold'],
].map(([name,cue,dose]) => ({
  name, cue, dose, category:'Core and stability', anatomy:'core', muscles:'Abdominals and obliques',
  equipment:name === 'Wall press march' ? 'Wall' : 'Bodyweight', sport:'Multi-sport',
  level:'Foundation', home:true, error:'Losing rib and pelvis position',
  progression:'Begin with a shorter range or hold. Increase gradually with steady breathing.',
}));

export const addedConditioning = [
  ['Band external rotation','Shoulder cuff','Stand with the elbow close to your side. Rotate outward slowly against a light band and return with control.','Band','cuff'],
  ['Scapular wall slide','Shoulder blade muscles','Keep the movement comfortable as you slide your forearms up the wall, then return slowly.','Wall','serratus'],
  ['Half-kneeling band row','Upper back and shoulder blade muscles','Pull the band toward your ribs while staying tall; return slowly without shrugging.','Band','back'],
  ['Suitcase march','Core and hips','Hold a light weight at one side and march slowly without leaning; switch sides.','Dumbbell or kettlebell','core'],
].map(([name,muscles,cue,equipment,anatomy])=>({name,muscles,cue,equipment,anatomy,category:anatomy==='core'?'Core and stability':'Upper-body strength',sport:'Multi-sport',level:'Foundation',home:false,error:'Rushing or using an uncomfortable range',progression:'Begin light, use a comfortable range and add resistance gradually.'}));

export const exercises = [...stockExercises, ...coachExercises, ...addedCore, ...addedConditioning];

export const workoutFocus = {
  pitching:'Pitching-specific', hitting:'Hitting-specific', rotation:'Rotational work',
  legdrive:'Leg drive', movement:'Injury resilience & movement quality', upper:'Upper-body strength',
  strength:'Lower-body strength', speed:'Speed / first step', quickness:'Quickness / change of direction', explosive:'Explosive movement',
};

const accessory = {
  core:'Dead bug', glutes:'Single-leg glute bridge', quads:'Supported split squat',
  calves:'Single-leg calf raise', back:'Prone W raise', cuff:'Prone W raise',
  delts:'Prone Y raise', serratus:'Scapular push-up', hipflexors:'A-march',
  adductors:'Lateral lunge', hamstrings:'Single-leg hinge reach',
};

const portable = new Set(['Bodyweight','Clear running lane','Clear movement area']);

const emphasis = {
  pitching:[0,5,1,3,4],
  hitting:[0,5,3,1,4],
  legdrive:[1,2,3,5,0],
  upper:[4,3,1,0,5],
  strength:[1,4,3,0,5],
  speed:[2,5,1,3,0],
  movement:[3,1,5,4,2],
  rotation:[0,1,3,5,4],
};

export function makePlan(settings) {
  const { focus, weeks, frequency, start, atHome, age, experience, intensity, workload, equipment, position, phase,
    sport, sets, reps, speedReps, recovery, location, development, groups = [] } = settings;
  const base = new Date(start + 'T12:00:00Z');
  if (!Object.hasOwn(emphasis, focus) || ![2,3,4,5,6,7,8].includes(weeks) ||
      ![1,2,3].includes(frequency) || !Number.isFinite(+base)) throw new Error('Check program inputs.');
  const foundation = age <= 12 || experience === 'new' || workload === 'high' || recovery === 'low' || intensity === 'low' || phase === 'injury_prevention';
  const home = atHome || location === 'home';
  const eligible = exercises.filter(item => {
    if (item.reviewRequired || (foundation && item.level !== 'Foundation')) return false;
    if (home) return item.home;
    if (equipment === 'bodyweight' && !portable.has(item.equipment) && item.name !== 'Wall press march') return false;
    if (equipment === 'medball' && !portable.has(item.equipment) && !item.equipment.startsWith('Medicine ball')) return false;
    if (location === 'field' && !portable.has(item.equipment) && !item.equipment.startsWith('Cones and')) return false;
    return true;
  });
  const requested = (development || '').toLowerCase();
  const order = [...emphasis[focus]];
  const priority = /rotat|swing/.test(requested) ? 0 : /leg|balance/.test(requested) ? 1 : /speed|agility|acceler/.test(requested) ? 2 : /core|stabil/.test(requested) ? 3 : -1;
  if (priority >= 0 && order.includes(priority)) order.unshift(...order.splice(order.indexOf(priority), 1));
  let selectedWeek = -1;
  let usedThisWeek = new Map();
  const seedBase = Number.isFinite(+settings.seed) && +settings.seed !== 0
    ? Math.abs(Math.trunc(+settings.seed)) : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  return Array.from({ length:weeks * frequency }, (_, index) => {
    const week = Math.floor(index / frequency);
    const day = index % frequency;
    if (week !== selectedWeek) { selectedWeek = week; usedThisWeek = new Map(); }
    const date = new Date(base);
    date.setUTCDate(base.getUTCDate() + week * 7 + day * 2);
    const movements = order.slice(0, foundation ? 4 : 5).map(category => {
      const candidates = eligible.filter(item => item.category === categories[category]);
      const skill = focus === 'pitching' ? /pitch|stride and brace/ : focus === 'hitting' ? /hitter|swing/ : null;
      const roleDrills = skill ? candidates.filter(item => skill.test(item.name.toLowerCase())) : [];
      const specific = candidates.filter(item => (item.sport === sport && sport !== 'Multi-sport') ||
        (position && item.name.toLowerCase().includes(position.toLowerCase().trim())));
      const coreChoices = category === 3 && /core|stabil/.test(requested)
        ? candidates.filter(item => addedCore.includes(item)) : [];
      const choices = roleDrills.length ? roleDrills : specific.length ? specific : coreChoices.length ? coreChoices : candidates;
      const alreadyUsed = usedThisWeek.get(category) || new Set();
      const freshChoices = choices.filter(candidate => !alreadyUsed.has(candidate.name));
      const pool = freshChoices.length ? freshChoices : choices;
      let random = (seedBase ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(category + 3, 0x85ebca6b)) >>> 0;
      random ^= random << 13; random ^= random >>> 17; random ^= random << 5;
      const item = pool.length ? pool[(random >>> 0) % pool.length] : null;
      if (!item) return null;
      alreadyUsed.add(item.name);
      usedThisWeek.set(category, alreadyUsed);
      const speed = item.dose === 'speed' || item.dose === 'power' || category === 2 ||
        (category === 0 && /toss|throw|slam/i.test(item.name));
      const hold = item.dose === 'hold' || /plank|hollow hold|brace|hover|balance|hold/.test(item.name.toLowerCase());
      const carry = item.dose === 'carry' || / carry/.test(item.name.toLowerCase());
      const sessionSets = foundation || week === 0 ? Math.min(2, sets) : sets;
      const prescription = hold ? '15–20 s with control' : carry ? '10–15 m or 15 s steady' :
        speed ? speedReps + ' crisp reps' : reps + ' controlled reps';
      return { ...item, sets:sessionSets, reps:prescription,
        rest:speed ? (intensity === 'power' && !foundation ? 120 : 90) : workload === 'high' ? 75 : 60,
        progressionNote:week === 0 ? 'Establish repeatable technique.' :
          'Progress only after coach review of movement quality and recovery.',
      };
    }).filter(Boolean);
    const selected = [...new Set(groups)].slice(0,2);
    const additional = selected.map(group => {
      if (!Object.hasOwn(accessory, group)) return null;
      const item = eligible.find(exercise => exercise.name === accessory[group]);
      if (!item || movements.some(exercise => exercise.name === item.name)) return null;
      return { ...item, sets:1, reps:'5 controlled reps or 15 s hold', rest:40,
        progressionNote:'Low-load accessory. Adjust or skip based on readiness.' };
    }).filter((item,index,list) => item && list.findIndex(other => other?.name === item.name) === index);
    return { scheduled_on:date.toISOString().slice(0,10),
      title:'Week ' + (week + 1) + ' · ' + workoutFocus[focus] + ' ' + (day + 1),
      exercises:[...movements,...additional],
    };
  });
}

export function homeWorkout(focus, cleared, readiness) {
  if (readiness !== 'ready') throw new Error('Keep your assigned program first. Check with your coach before adding work while recovery is low.');
  const available = [...new Map(exercises.filter(item => item.home && cleared.includes(item.name))
    .map(item => [item.name.toLowerCase(), item])).values()];
  if (!available.length) throw new Error('Select movements your coach has taught and cleared for home.');
  const order = emphasis[focus];
  return available.sort((a,b) => order.indexOf(categories.indexOf(a.category)) - order.indexOf(categories.indexOf(b.category)))
    .slice(0,4).map(item => ({ ...item, sets:2, reps:'6 comfortable reps or 15 s hold', rest:60 }));
}

export function measure(fps, frames, distance, unit = 'in') {
  if (![fps, distance].every(value => Number.isFinite(value) && value > 0) ||
      !Number.isSafeInteger(frames) || frames < 1) throw new Error('Enter a positive frame rate, whole frame count and measured distance.');
  const seconds = frames / fps;
  const meters = unit === 'in' ? distance * 0.0254 : distance;
  const speed = meters / seconds;
  if (!Number.isFinite(speed) || !Number.isFinite(seconds) || seconds <= 0) throw new Error('Measurement is outside the supported range.');
  return { seconds, speed, meters };
}

// Recognize a deliberately small vocabulary so freeform coaching notes never
// silently change the prescription.
export function workoutBrief(text) {
  const words = { one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10 };
  const input = text.toLowerCase();
  const count = (suffix, min, max) => {
    const match = input.match(new RegExp('\\b(\\d{1,2}|' + Object.keys(words).join('|') + ')\\s+' + suffix + '\\b'));
    const value = match && (words[match[1]] || Number(match[1]));
    return value >= min && value <= max ? String(value) : null;
  };
  const focus = input.match(/\b(pitch(?:ing)?|hitt?ing|batting|leg drive|upper body|strength|speed|acceleration|first step|agility|change of direction|movement|rotational power|rotation|core|stability|injury prevention|durability)\b/)?.[1];
  const normalizedFocus = focus && ({pitch:'pitching',pitching:'pitching',hit:'hitting',hitting:'hitting',batting:'hitting',
    'leg drive':'legdrive','upper body':'upper',strength:'strength',speed:'speed',acceleration:'speed','first step':'speed',
    agility:'speed','change of direction':'speed',movement:'movement','rotational power':'rotation',rotation:'rotation',
    core:'movement',stability:'movement','injury prevention':'movement',durability:'movement'})[focus];
  const gear = input.match(/\b(bodyweight|no equipment|bands?|medicine ball|med ball|kettlebells?|dumbbells?|full gym|home)\b/);
  const intensity = /\b(easy|light|technique|recovery|low intensity)\b/.test(input) ? 'low' :
    /\b(explosive|high intent|powerful|intense|hard)\b/.test(input) ? 'power' : null;
  const workload = /\b(doubleheader|tournament|game yesterday|heavy workload|practice today|high workload)\b/.test(input) ? 'high' : null;
  const recovery = /\b(tired|fatigued|poor sleep|sore|soreness|tight|tightness|low recovery|not recovered)\b/.test(input) ? 'low' :
    /\b(fresh|well rested|recovered)\b/.test(input) ? 'normal' : null;
  const spokenSport = input.match(/\b(softball|baseball|football|track(?: and field)?|sprint(?:ing)?)\b/)?.[1];
  const location = /\b(at home|home workout|from home)\b/.test(input) ? 'home' :
    /\b(on the field|field|track)\b/.test(input) ? 'field' : null;
  const development = input.match(/\b(?:work on|develop|improve|needs help with)\s+(.{2,100}?)(?=\b(?:for|with|using|at|tomorrow|today|in)\b|[.!?]|$)/)?.[1]?.trim();
  return Object.fromEntries(Object.entries({
    weeks:count('weeks?',2,6), frequency:count('sessions? per week',1,3),
    sets:count('sets?',1,5), reps:count('strength reps?',1,20),
    speedReps:count('(?:speed|power) reps?',1,10),
    focus:normalizedFocus, sport:spokenSport && (spokenSport === 'sprinting' ? 'track' : spokenSport),
    intensity, workload, recovery,
    equipment:gear && (/no equipment|bodyweight/.test(gear[0]) ? 'bodyweight' : /med(?:icine)? ball/.test(gear[0]) ? 'medball' : 'gym'),
    location, development,
  }).filter(([,value]) => value != null));
}
