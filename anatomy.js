export const muscles = {
  delts: ['Deltoids', 'The deltoids raise the upper arm and help stabilize the shoulder under load.', 'Dumbbell overhead press'],
  chest: ['Pectorals', 'The pectorals draw the upper arm toward the chest and contribute to pressing.', 'Push-up'],
  core: ['Abdominals', 'The abdominal muscles help control trunk position and transfer force between the upper and lower body.', 'Dead bug'],
  arms: ['Biceps and triceps', 'The biceps bend the elbow and the triceps straighten it.', 'Close-grip push-up'],
  quads: ['Quadriceps', 'The quadriceps straighten the knee and help control the descent during squats and landings.', 'Split squat'],
  calves: ['Calves', 'The calf muscles point the foot and help control the ankle during walking, running and jumping.', 'Single-leg calf raise'],
  back: ['Upper back and lats', 'The upper back moves the shoulder blades. The lats draw the upper arm down and back.', 'Chest-supported dumbbell row'],
  glutes: ['Glutes', 'The glutes extend the hip and help stabilize the pelvis during single-leg work.', 'Single-leg glute bridge'],
  hamstrings: ['Hamstrings', 'The hamstrings bend the knee, extend the hip and help decelerate the leg during running.', 'Single-leg Romanian deadlift'],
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

// Points denote approximate muscle regions on clothing, including deep groups.
export const athleteRegions = {
  front: {
    delts:[69,23], chest:[47,26], arms:[33,31], serratus:[64,34], core:[48,39],
    forearms:[73,43], hipflexors:[61,47], adductors:[44,53], quads:[59,57],
  },
  back: {
    cuff:[64,24], back:[44,31], glutes:[54,46], hamstrings:[43,59], calves:[57,76],
  },
};

export const muscleCapacity = {
  delts:['Repeated arm lifts can feel slower or harder as capacity drops.','Build shoulder strength gradually before increasing overhead work.'],
  chest:['Repeated pressing or bringing the arm across the body can fatigue sooner.','Increase pressing and swing workload gradually and allow recovery between hard days.'],
  core:['Control of the trunk can fade during repeated rotation, changes of direction or force transfer.','Progress trunk strength and endurance before adding high-speed rotational volume.'],
  arms:['Repeated elbow bending or straightening can feel less powerful late in a set.','Gradually build elbow strength and avoid sudden jumps in repeated throws or pressing.'],
  quads:['The athlete may lose braking capacity or fatigue earlier in a squat, landing or rise.','Build lower-body strength before increasing hard landings or repeated deceleration.'],
  calves:['Push-off and repeated ground contacts can feel less springy, or tire sooner.','Build calf strength and spread increases in sprinting, hopping and running over time.'],
  back:['Upper-body pulling and control of the shoulder blade may fatigue earlier.','Build upper-back strength and allow recovery between demanding throwing days.'],
  glutes:['The athlete may have less hip drive or lose single-leg stability under fatigue.','Progress hip strength and single-leg workload before increasing high-speed cuts and sprints.'],
  hamstrings:['Fast running or repeated hip extension can lose power and feel less controlled.','Build hamstring strength and reintroduce high-speed running progressively after time off.'],
  adductors:['Wide or lateral work can feel less stable as the inner thigh tires.','Build lateral strength gradually before increasing cut angle, speed or volume.'],
  hipflexors:['Lifting the thigh repeatedly can feel heavy as sprinting or footwork continues.','Build hip flexor capacity gradually and space hard speed sessions.'],
  cuff:['The shoulder may fatigue earlier during repeated throws or arm elevation.','Increase throwing intensity and volume separately. Follow age-appropriate throwing limits and recovery.'],
  forearms:['Grip endurance or fine hand control may fade during repeated swings, catches or throws.','Build grip workload gradually and allow recovery between intensive batting and throwing sessions.'],
  serratus:['Repeated reaching can feel heavier as shoulder-blade control tires.','Build capacity with controlled shoulder-blade exercises before increasing repeated overhead loading.'],
};
