import { exercises, workoutFocus } from './training.js?v=26';

function nameKey(value) {
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

const spokenHours = ['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
let generationSerial = 0;
const recentByFocus = new Map();

function briefTime(text) {
  const clock = text.match(/\b(?:at\s+)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?::(\d{2}))?\s*([ap])\s*\.?\s*m\b/i);
  const military = text.match(/\bat\s+(\d{1,2}):(\d{2})\b/i);
  if (!clock && !military) return null;
  const match = clock || military;
  const hour = Number(match[1]) || spokenHours.indexOf(match[1].toLowerCase()) + 1;
  const minute = Number(match[2] || 0);
  if (minute >= 60 || hour > (clock ? 12 : 23) || (clock && hour < 1)) return null;
  const value = clock ? hour % 12 + (match[3].toLowerCase() === 'p' ? 12 : 0) : hour;
  return String(value).padStart(2,'0') + ':' + String(minute).padStart(2,'0');
}
export function timedBrief(text, roster = []) {
  const normalized = nameKey(text);
  const durations = [...normalized.matchAll(/\b(20|25|30|twenty|twenty five|thirty)\s*(?:min(?:ute)?s?)\b/g)];
  const duration = durations.at(-1)?.[1];
  const sport = /\b(softball|baseball|football|track and field|track)\b/.exec(normalized)?.[1];
  const focus = /\b(pitch(?:ing)?|hitt?ing|batting|leg drive|rotational work|rotation|core|speed|first step|acceleration|agility|change of direction|lower body strength|upper body strength|strength|stability|injury prevention)\b/.exec(normalized)?.[1];
  const gear = /\b(bodyweight|no equipment|band|medicine ball|med ball|full gym|gym|home)\b/.exec(normalized)?.[1];
  const matches = roster.filter(athlete => {
    const name = nameKey(athlete.display_name);
    return name && (' '+normalized+' ').includes(' '+name+' ');
  });
  return {
    minutes:duration ? (/^(20|twenty)$/.test(duration) ? 20 : /^(25|twenty five)$/.test(duration) ? 25 : 30) : null,
    tomorrow:/\btomorrow\b/.test(normalized),
    time:briefTime(text),
    athlete:matches.length === 1 ? matches[0].id : null,
    ambiguous:matches.length > 1,
    core:/\bcore\b/.test(normalized),
    rotation:/\b(?:rotat(?:ion|ional)|obliques)\b/.test(normalized),
    drive:/\bleg drive\b/.test(normalized),
    caution:/\b(?:low(?:er)? back|lumbar|back friendly)\b/.test(normalized),
    pain:/\b(?:pain|injur(?:y|ed))\b/.test(normalized.replace(/\b(?:pain free|no pain|no injury)\b/g,'')),
    sport:sport === 'track' || sport === 'track and field' ? 'Track' : sport ? sport[0].toUpperCase()+sport.slice(1) : null,
    focus:focus ? ({pitch:'pitching',pitching:'pitching',hitting:'hitting',batting:'hitting','leg drive':'legdrive',
      'rotational work':'rotation',rotation:'rotation',core:'movement',speed:'speed','first step':'speed',acceleration:'speed',
      agility:'speed','change of direction':'speed','lower body strength':'strength','upper body strength':'upper',
      strength:'strength',stability:'movement','injury prevention':'movement'})[focus] : null,
    equipment:gear ? (/bodyweight|no equipment/.test(gear) ? 'bodyweight' : /med(?:icine)? ball/.test(gear) ? 'medball' : 'gym') : null,
    development:/\b(?:core|lower back|back|rotation|rotational|leg drive|acceleration|first step|shoulder|single leg|balance)\b/.exec(normalized)?.[0] || null,
    recovery:/\b(?:tired|fatigued|sore|soreness|tight|tightness|poor sleep|low recovery|not recovered)\b/.test(normalized) ? 'low' : null,
    workload:/\b(?:doubleheader|tournament|game yesterday|practice today|high workload)\b/.test(normalized) ? 'high' : null,
    intensity:/\b(?:easy|light|recovery|technique only)\b/.test(normalized) ? 'low' : /\b(?:explosive|high intent|intense)\b/.test(normalized) ? 'power' : null,
    home:/\b(?:at home|home workout|from home)\b/.test(normalized),
  };
}

export function makeTimedWorkout(settings, start) {
  const cautious = settings.backFriendly || settings.workload === 'high' || settings.recovery === 'low';
  const trained = settings.experience === 'trained' && settings.age > 12 && !cautious && settings.intensity !== 'low';
  const home = settings.location === 'home';
  const requestedSeed = Number.isFinite(+settings.seed) ? Math.abs(Math.trunc(+settings.seed)) : 0;
  const seed = requestedSeed || ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  const usedExercises = new Set();
  const historyKey = [settings.focus || 'general',settings.equipment || 'any',home?'home':'gym'].join(':');
  const recent = recentByFocus.get(historyKey) || [];
  const available = exercise => !exercise.reviewRequired && (!home || exercise.home) &&
    (settings.equipment === 'bodyweight' ? ['Bodyweight','Clear running lane','Clear movement area','Wall'].includes(exercise.equipment) :
      settings.equipment === 'medball' ? ['Bodyweight','Clear running lane','Clear movement area','Wall'].includes(exercise.equipment) || exercise.equipment.startsWith('Medicine ball') : true);
  const choose = (category, fallback, predicate = () => true, offset = 0) => {
    const options = exercises.filter(exercise => exercise.category === category && available(exercise) && predicate(exercise));
    const unused = options.filter(exercise => !usedExercises.has(exercise.name));
    const fresh = unused.filter(exercise => !recent.some(workout => workout.includes(exercise.name)));
    const pool = fresh.length ? fresh : unused.length ? unused : options;
    let random = (seed ^ Math.imul(++generationSerial, 0x9e3779b1) ^ Math.imul(offset + 1, 0x85ebca6b)) >>> 0;
    random ^= random << 13; random ^= random >>> 17; random ^= random << 5;
    const selected = pool.length ? pool[(random >>> 0) % pool.length] : exercises.find(ex => ex.name === fallback);
    if (selected?.name) usedExercises.add(selected.name);
    return selected?.name || fallback;
  };
  const role = String(settings.position || '').toLowerCase();
  const pitchingFocus = settings.focus === 'pitching' || /pitcher|pitching/.test(role);
  const specific = settings.focus === 'explosive' ? /pogo hop|squat jump|broad jump and stick|lateral bound and stick/i : pitchingFocus ? null :
    settings.focus === 'hitting' || /hitter|batter|batting/.test(role) ? /hitter|rotational shadow swing/i :
    /catcher|catching/.test(role) ? /catcher/i : /field|infield|outfield/.test(role) ? /fielding|infield|outfield|drop step/i : null;
  const coreDrill = cautious ? choose('Core and stability','Supine heel slide',ex=>/dead bug|heel slide|bird dog/i.test(ex.name),1) :
    choose('Core and stability','Dead bug',()=>true,seed % 5);
  const rotationDrill = settings.rotation && !cautious ? choose('Rotational power','Standing hip turn',()=>true,2) : 'Bird dog';
  const mainLift = settings.focus === 'upper' ? choose('Upper-body strength','Push-up',()=>true,3) :
    choose('Single-leg strength',trained && settings.equipment === 'gym' ? 'Dumbbell reverse lunge' : 'Supported split squat',()=>true,4);
  const speedDrill = cautious ? choose('Speed and agility','Wall march',ex=>/wall march|wall switch|a-march|a-skip|ankling/i.test(ex.name),5) :
    choose('Speed and agility','A-march',ex=>settings.focus === 'quickness' ? /deceleration stick|lateral shuffle|shuffle to stick|45.degree cut/i.test(ex.name) : settings.focus === 'speed' ? /first.step|acceleration|falling start|two.point|three.point/i.test(ex.name) : /a-march|a-skip|wall march|wall switch|ankling|first.step|acceleration|deceleration/i.test(ex.name),6);
  const sportDrill = pitchingFocus ? choose('Upper-body strength','Prone W raise',ex=>/prone w raise|prone y raise|band row|band pull-apart|face pull|band external rotation|scapular wall slide/i.test(ex.name),7) : specific && !cautious ? choose('Sport-specific athleticism',settings.focus === 'hitting' || /hitter|batter/.test(role) ? 'Hitter load and launch rehearsal' : /catcher|catching/.test(role) ? 'Catcher stance rise' : 'Fielding ready-position shift',ex=>specific.test(ex.name),7) : '';
  const legDriveRequested = settings.drive || settings.focus === 'legdrive';
  const legDriveDrill = choose('Single-leg strength',legDriveRequested ? 'Reverse Lunge to Knee Up' : 'Single-leg glute bridge',
    ex=>legDriveRequested ? /reverse lunge to knee up|split squat|lateral lunge|step up/i.test(ex.name) : /single.leg glute bridge|single.leg deadlift|reverse lunge|split squat/i.test(ex.name),8);
  const movementDrill = sportDrill || choose('Speed and agility',home || cautious ? 'Athletic stance reset' : trained ? '45-degree cut' : 'Shuffle to stick',
    ex=>home || cautious ? /shuffle to stick|wall march|wall switch|a.march|ankling|deceleration stick/i.test(ex.name) : trained ? /45.degree cut|90.degree cut|shuffle to stick|u.drill|lateral shuffle|first.step/i.test(ex.name) : /shuffle to stick|lateral shuffle|u.drill|first.step|acceleration|drop step|deceleration stick/i.test(ex.name),9);
  const blocks = [
    ['Stretch & prep',[
      [choose('Rotational power','Standing hip turn',ex=>/standing hip turn|half.kneeling rotation|split.stance hip turn|pivot and stick|stride and rotate|bowler step and turn|step.behind turn|rotational shadow swing/i.test(ex.name) && (!pitchingFocus || !/shadow swing|bowler step|stride and rotate/i.test(ex.name)),0),1,1,'6 easy reps per side',0],
      [choose('Speed and agility','Wall march',ex=>/wall march|wall switch|a-march|a-skip|ankling/i.test(ex.name),1),1,1,'6 relaxed steps per side',0,'Use this as a gentle warm-up and keep the range comfortable.'],
    ]],
    ['Core & rotation',[
      [coreDrill,1,2,'6 controlled reps per side',30],
      [rotationDrill,settings.rotation && !cautious ? 1 : 0,2,'5 controlled reps per side',30],
    ]],
    ['Main lift & leg drive',[
      [mainLift,1,3,`${settings.reps || 8} controlled reps`,60],
      [legDriveDrill,1,2,'6 controlled reps per side',45],
    ]],
    ['Movement, speed & agility',[
      [speedDrill,1,3,'3 easy passes or short reps',60],
      [movementDrill,1,2,home || cautious ? '3 controlled reps per side' : '3 crisp reps per side',75,
        cautious ? 'Use slow, pain-free footwork. Leave out hard cuts and sprinting.' : undefined],
    ]],
  ];
  const options = [...new Set(settings.groups || [])].filter(group=>group!=='core');
  const accessory = options.includes('delts') ? 'Prone Y raise' : options.includes('cuff') ? 'Prone W raise' : '';
  if (accessory && blocks[1][1][1]) blocks[1][1][1][0] = accessory;
  const rows=blocks.flatMap(([section, drills])=>drills.filter(([,include])=>include>0).map(([name,,sets,reps,rest,cue])=>{
    const exercise=exercises.find(item=>item.name===name);
    return { ...exercise, name, section, sets, reps, rest, cue:cue || exercise?.cue || '' };
  }));
  recentByFocus.set(historyKey,[...recent.slice(-2),rows.map(row=>row.name)]);
  if (cautious) rows[0].progressionNote = 'Use only comfortable, coach-cleared ranges. Build control before loaded rotation or fast cuts. Stop any drill that causes or increases symptoms.';
  const time = settings.time && /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.time)
    ? new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(new Date(start+'T'+settings.time))
    : '';
  return { scheduled_on:start, title:(time ? time+' · ' : '')+(settings.rotation ? 'Core & rotational work' : workoutFocus[settings.focus] || 'GRIT session'), exercises:rows,
    brief: settings.development ? `Emphasis: ${settings.development}. ${settings.recovery === 'low' ? 'Reduced work for lower readiness.' : settings.workload === 'high' ? 'Volume moderated for existing workload.' : 'Adjust to athlete readiness.'}` : '' };
}
