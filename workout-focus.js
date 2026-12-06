const movementPurposes = [
  [/heel slide|dead bug/, ['core'], 'Build trunk control while the legs move.'],
  [/bird dog/, ['core','glutes'], 'Keep the pelvis steady as opposite limbs reach.'],
  [/wall press march/, ['core','hipflexors'], 'Practice holding the trunk steady during an alternating knee drive.'],
  [/side plank|kneeling side brace/, ['core','glutes'], 'Build side-body support to resist sagging or tipping.'],
  [/plank|hollow|heel tap|brace|hover/, ['core'], 'Build the ability to hold trunk position under light fatigue.'],
  [/hip prep march|a-march|wall march/, ['hipflexors','core'], 'Rehearse knee lift and balance before faster footwork.'],
  [/standing hip turn|half-kneeling rotation|split-stance hip turn/, ['core','glutes'], 'Rehearse controlled rotation through the hips and trunk.'],
  [/calf raise|pogo|ankling/, ['calves'], 'Build ankle push-off capacity for running and repeated ground contacts.'],
  [/lateral lunge|curtsy step-back/, ['adductors','glutes','quads'], 'Build strength to load one leg and push back toward center.'],
  [/split squat|lunge|step-up/, ['quads','glutes'], 'Build single-leg strength and control for push-off and braking.'],
  [/glute bridge|hinge/, ['glutes','hamstrings'], 'Build hip extension for stronger push-off.'],
  [/scapular push-up/, ['serratus','core'], 'Build shoulder-blade control while supporting body weight.'],
  [/row|pull-apart|face pull|lat pulldown|chin-up/, ['back','arms'], 'Build pulling strength and control around the shoulder blades.'],
  [/prone y raise|prone w raise/, ['back','delts'], 'Build shoulder-blade control during arm movement.'],
  [/push-up|bench press|floor press/, ['chest','arms','core'], 'Build pushing strength while keeping the trunk steady.'],
  [/pivot and stick|shuffle to stick|cut|deceleration/, ['glutes','quads','calves'], 'Practice absorbing momentum and stabilizing before changing direction.'],
  [/athletic stance reset/, ['quads','glutes'], 'Rehearse finding a balanced stance before moving again.'],
  [/pallof press|pallof step-out/, ['core'], 'Build the ability to resist a sideways pull without twisting.'],
  [/suitcase carry|offset front-rack carry/, ['core','forearms'], 'Resist leaning while carrying weight on one side.'],
];

const categoryPurposes = {
  'Rotational power': [['core','glutes'], 'Practice transferring effort through the hips and trunk during a turn.'],
  'Single-leg strength': [['quads','glutes'], 'Develop strength and balance on one leg.'],
  'Speed and agility': [['calves','glutes','hamstrings'], 'Build lower-body coordination for quicker footwork.'],
  'Core and stability': [['core'], 'Build trunk control to support the rest of the workout.'],
  'Upper-body strength': [[], 'Build upper-body strength for repeated athletic effort.'],
  'Sport-specific athleticism': [['quads','glutes'], 'Prepare the lower body for sport footwork and changes in position.'],
};

export function movementFocus(exercise) {
  if (exercise.reviewRequired) return { groups:[], why:'' };
  const specific = movementPurposes.find(([pattern]) => pattern.test(exercise.name.toLowerCase()));
  if (specific) return { groups:specific[1], why:specific[2] };
  const [groups,why] = categoryPurposes[exercise.category] || [[], ''];
  return { groups:groups.length ? groups : exercise.anatomy ? [exercise.anatomy] : [], why };
}

export function sessionFocus(exercises) {
  const counts = new Map();
  for (const exercise of exercises) {
    for (const group of movementFocus(exercise).groups) {
      counts.set(group,(counts.get(group) || 0) + 1);
    }
  }
  return [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a));
}
