export const muscles = {
  delts: ['Deltoids', 'The deltoids raise the upper arm and help stabilize the shoulder under load.', 'Dumbbell overhead press'],
  chest: ['Pectorals', 'The pectorals draw the upper arm toward the chest and contribute to pressing.', 'Push-up'],
  core: ['Abdominals', 'The abdominal muscles help control trunk position and transfer force between the upper and lower body.', 'Dead bug'],
  arms: ['Biceps and triceps', 'The biceps bend the elbow and the triceps straighten it.', 'Chin-up and close-grip push-up'],
  quads: ['Quadriceps', 'The quadriceps straighten the knee and help control the descent during squats and landings.', 'Split squat'],
  calves: ['Calves', 'The calf muscles point the foot and help control the ankle during walking, running and jumping.', 'Single-leg calf raise'],
  back: ['Upper back and lats', 'The upper back moves the shoulder blades. The lats draw the upper arm down and back.', 'Chest-supported dumbbell row'],
  glutes: ['Glutes', 'The glutes extend the hip and help stabilize the pelvis during single-leg work.', 'Glute bridge'],
  hamstrings: ['Hamstrings', 'The hamstrings bend the knee, extend the hip and help decelerate the leg during running.', 'Dumbbell Romanian deadlift'],
};

export function anatomy(back = false) {
  const targets = back ? [
    ['back','M89 51 Q110 59 131 51 L142 70 131 117 110 131 89 117 78 70Z'],
    ['glutes','M88 129 Q110 137 132 129 L137 153 Q110 174 83 153Z'],
    ['hamstrings','M85 160 L107 168 103 216 85 217Z M135 160 L113 168 117 216 135 217Z'],
  ] : [
    ['chest','M91 60 Q110 68 129 60 L137 82 Q110 102 83 82Z'],
    ['core','M91 91 Q110 99 129 91 L127 126 110 140 93 126Z'],
    ['quads','M87 145 L108 151 102 212 85 217Z M133 145 L112 151 118 212 135 217Z'],
  ];
  targets.push(
    ['delts','M83 54 L92 61 83 82 68 80 Q69 61 83 54Z M137 54 L128 61 137 82 152 80 Q151 61 137 54Z'],
    ['arms','M68 83 L83 85 67 139 56 136Z M152 83 L137 85 153 139 164 136Z'],
    ['calves','M85 222 L102 220 97 266 86 266Z M135 222 L118 220 123 266 134 266Z'],
  );
  return `<svg viewBox="0 0 220 290" aria-label="${back ? 'Back' : 'Front'} muscle map">
<circle cx="110" cy="31" r="18" fill="#58677a"/>
<path fill="#58677a" d="M98 47H122L153 56 170 144 161 154 148 148 138 116 143 172 138 268 149 278 124 279 111 184 96 279 71 278 82 268 77 172 82 116 72 148 59 154 50 144 67 56Z"/>
${targets.map(([id, path]) => `<path role="button" tabindex="0" aria-label="${muscles[id][0]}" aria-pressed="false" data-muscle="${id}" d="${path}"/>`).join('')}</svg>`;
}
