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
  adductors: ['Hip adductors', 'The inner-thigh muscles help control the leg and pelvis during wide steps, braking and rotation.', 'Lateral lunge'],
  hipflexors: ['Hip flexors', 'The iliopsoas and other hip flexors lift the thigh and support fast leg recovery.', 'Wall march'],
  cuff: ['Rotator cuff', 'Four deep shoulder muscles help center the upper arm in the socket during elevation, rotation and deceleration.', 'Prone W raise'],
  forearms: ['Forearm muscles', 'The forearm muscles support grip, wrist position and fine control of the ball, bat or glove.', 'Farmer carry'],
  serratus: ['Serratus anterior', 'Moves the shoulder blade around the rib cage and helps it rotate upward as the arm rises.', 'Scapular push-up'],
};

export const muscleLoad = {
  delts:['Build controlled pressing and reaching tolerance gradually.','Raising the shoulder toward the ear or leaning back may increase neck or upper-back effort.'],
  chest:['Progress pressing range and intensity gradually.','A flared rib cage or forward shoulder position can shift perceived work toward the front shoulder.'],
  core:['Progress holds and rotation from controlled to fast.','An athlete may arch the low back or lose pelvic control as the trunk tires.'],
  arms:['Build elbow flexion and extension strength before adding aggressive volume.','Rushed elbow action can make the shoulder or forearm feel like it is doing more work.'],
  quads:['Progress squatting, landing and braking from slow to fast at the athlete’s tolerance.','Avoiding knee bend can shift braking demands toward the hip or ankle.'],
  calves:['Progress calf raises, hops and running volume in separate steps.','Shortening push-off or rolling off the foot can make the shin, knee or hip feel more taxed.'],
  back:['Build rowing and shoulder-blade control before increasing high-intent volume.','Shrugging or bracing the neck can accompany fatigue around the shoulder blade.'],
  glutes:['Train controlled single-leg loading before progressing to fast or reactive reps.','A drop in pelvic control can increase perceived effort in the outer hip, back or knee.'],
  hamstrings:['Progress hip hinges and running exposures, with recovery between fast sessions.','An athlete may shorten stride or shift extension toward the glutes or low back.'],
  adductors:['Build controlled lateral loading before adding deeper reach or sharper cuts.','Turning the foot or twisting the torso to avoid loading the hip may shift effort toward the knee or outer hip.'],
  hipflexors:['Progress marching toward fast thigh recovery without adding volume abruptly.','Arching the low back or hiking the hip can accompany difficulty lifting the thigh under control.'],
  cuff:['Progress easy throwing and shoulder strength before repeated high-intent throws.','Shrugging, changing arm path or extra outer-shoulder effort can appear with fatigue.'],
  forearms:['Build grip and wrist endurance and vary demands across batting, throwing and catching.','An athlete may overgrip or stiffen the elbow and feel more tension around the wrist or elbow.'],
  serratus:['Practice controlled shoulder-blade movement and progressively load overhead motion.','Excessive shrugging or rib flare can shift effort toward the neck or low back.'],
};

const front = {
  delts:[67,19], chest:[45,23], serratus:[61,30], core:[49,35], arms:[35,29],
  forearms:[77,38], hipflexors:[61,43], adductors:[53,52], quads:[44,56], calves:[39,73],
};
const rear = {
  delts:[34,20], cuff:[63,22], back:[45,30], glutes:[56,45], hamstrings:[41,57],
  calves:[55,73], arms:[69,30], forearms:[23,38],
};
export const rearMuscles = ['back','cuff','glutes','hamstrings'];

export function anatomy(back = false) {
  const view = back ? 'Back' : 'Front';
  return `<div class="anatomy-plate" role="group" aria-label="${view} muscle map">
    <img src="./images/anatomy-${back ? 1 : 0}.webp" width="620" height="827" alt="${view} view of superficial muscles">
    ${Object.entries(back ? rear : front).map(([id,[x,y]]) =>
      `<button class="anatomy-marker" type="button" aria-label="${muscles[id][0]}" aria-pressed="false" data-muscle="${id}" style="--x:${x}%;--y:${y}%"></button>`
    ).join('')}
  </div>`;
}
