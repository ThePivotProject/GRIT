import { exercises, workoutFocus } from './training.js?v=7';

function nameKey(value) {
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

export function timedBrief(text, roster = []) {
  const normalized = nameKey(text);
  const durations = [...normalized.matchAll(/\b(25|30|twenty five|thirty)\s*(?:min(?:ute)?s?)\b/g)];
  const duration = durations.at(-1)?.[1];
  const matches = roster.filter(athlete => {
    const name = nameKey(athlete.display_name);
    return name && (' '+normalized+' ').includes(' '+name+' ');
  });
  return {
    minutes:duration ? (/^(25|twenty five)$/.test(duration) ? 25 : 30) : null,
    tomorrow:/\btomorrow\b/.test(normalized),
    athlete:matches.length === 1 ? matches[0].id : null,
    ambiguous:matches.length > 1,
    core:/\bcore\b/.test(normalized),
    rotation:/\b(?:rotat(?:ion|ional)|obliques)\b/.test(normalized),
    drive:/\bleg drive\b/.test(normalized),
    caution:/\b(?:low(?:er)? back|lumbar|back friendly)\b/.test(normalized),
    pain:/\b(?:pain|injur(?:y|ed))\b/.test(normalized.replace(/\b(?:pain free|no pain|no injury)\b/g,'')),
  };
}

export function makeTimedWorkout(settings, start) {
  const minutes = settings.minutes === 25 ? 25 : 30;
  const cautious = settings.backFriendly || settings.workload === 'high' || settings.recovery === 'low';
  const trained = settings.experience === 'trained' && settings.age > 12 && !cautious && settings.intensity !== 'low';
  const home = settings.location === 'home';
  const lift = trained && settings.equipment === 'gym' && settings.location === 'gym'
    ? 'Dumbbell reverse lunge' : 'Supported split squat';
  const blocks = [
    ['Stretch & prep',[
      ['Standing hip turn',1,1,'Easy, comfortable range',0],
      ['Hip prep march',1,1,'Easy alternating steps',0,'Use this as a gentle warm-up and keep the range comfortable.'],
    ]],
    ['Core & rotation',[
      ['Dead bug',3,2,'5 controlled reps per side',30],
      [settings.rotation && !cautious ? 'Half-kneeling rotation' : 'Bird dog',
        minutes === 25 ? 3 : 4,2,'5 controlled reps per side',30],
    ]],
    ['Main lift & leg drive',[
      [settings.focus === 'upper' ? 'Push-up' : lift,minutes === 25 ? 5 : 6,2,'6 controlled reps',45],
      [settings.drive || settings.focus === 'legdrive' ? 'Reverse Lunge to Knee Up' : 'Single-leg glute bridge',
        minutes === 25 ? 4 : 5,2,'5 controlled reps per side',45],
    ]],
    ['Movement, speed & agility',[
      [home || cautious ? 'Athletic stance reset' : 'A-march',minutes === 25 ? 3 : 4,2,'3 easy passes or short reps',45],
      [home || cautious ? 'Pivot and stick' : trained ? '45-degree cut' : 'Shuffle to stick',
        minutes === 25 ? 5 : 6,2,home || cautious ? '3 controlled reps per side' : '3 crisp reps per side',60,
        cautious ? 'Use slow, pain-free footwork. Leave out hard cuts and sprinting.' : undefined],
    ]],
  ];
  const options = [...new Set(settings.groups || [])].filter(group=>group!=='core');
  const accessory = options.includes('delts') ? 'Prone Y raise' : options.includes('cuff') ? 'Prone W raise' : '';
  if (accessory) blocks[1][1][1][0] = accessory;
  const rows=blocks.flatMap(([section, drills])=>drills.map(([name,time,sets,reps,rest,cue])=>{
    const exercise=exercises.find(item=>item.name===name);
    return { ...exercise, name, section, minutes:time, sets, reps, rest, cue:cue || exercise?.cue || '' };
  }));
  if (cautious) rows[0].progressionNote = 'Use only comfortable, coach-cleared ranges. Build control before loaded rotation or fast cuts. Stop any drill that causes or increases symptoms.';
  return { scheduled_on:start, title:minutes+' min · '+(settings.rotation ? 'Core & rotational work' : workoutFocus[settings.focus] || 'GRIT session'), exercises:rows };
}
