// Preserve program-specific names. Unconfirmed variations are searchable in
// the vault and stay out of automatic prescriptions.
const groups = {
  'Dynamic Stretch': [
    'Pigeon Pose', 'Flexor Slow Lunge forward', 'Elevated 4 point golden ticket stretch',
    'Speed stretch (Calf and Achilles)', 'Shoulders against wall / lean into',
  ],
  'Core': [
    'Flutter Kicks 15,20,30 seconds', 'Hollow Body Hold', 'Hollow Body Raise', 'Staggered Sit Ups',
    'The Ferris Wheel Ball Transfer', 'Windshield Wipers', 'Russian Twists',
    'Kneeling Landmine Core Half Rotations', 'All the way up and side to side!', 'Heel Taps',
    'Planks', 'Plank Leg Drops', 'Candlesticks!',
  ],
  'Main Lift': [
    'Goblet Squat Elevators', 'Trap Bar B Stance Deadlift', 'Dumbbell RDL Single Leg', 'Stomp Squats',
    'Battle Rope!', 'Curtsey Squats', 'Standing Hip Squats', 'Low KB Hip Flex', 'Front Squats',
    'Grip and Hit Curls 3 ways!', 'Lat Pulldowns', 'Single Arm Lat Pulldowns', 'Face Pulls',
    'Stomp Shoulder Press', 'Jumping Lunges', 'Reverse Lunge to Knee Up', 'Chest Flys',
    'Resistance Band Back Flys', 'The Pitchers Press 3 Ways', 'Shoulders 3 Ways',
    'Close Grip Lat Pulldowns', 'Farmers Carries', 'Trap Bar Squats', 'Trap Bar Gauntlet!',
    'Iso Trap Bar Holds', 'Calf Raises 3 Ways!',
  ],
  'Agility': [
    'U-Drill', 'Lateral Bounds', 'Line Hops', 'Single Leg Line Hops', 'Pogo Hops', 'Pogo Jumps',
    'Box Jumps', 'Seated Box Caroms', 'Hurdle Lateral drive hops', 'First Step Drill',
    'Over the shoulder runs', '5-10-5 Drill', 'Studder Steps to CID', 'Single Leg Hop Ups',
    'Hamstring back Walks', 'Heel Walks', 'Calf Raise in Lunge',
  ],
};

const confirmed = {
  'Pigeon Pose': ['Dynamic Stretch','hipflexors','Bodyweight','Keep the front hip comfortable; use hand support and do not force depth.','hold',true],
  'Flexor Slow Lunge forward': ['Dynamic Stretch','hipflexors','Bodyweight and pad','Keep the torso tall and use a small hip shift without arching the low back.','reps',true],
  'Speed stretch (Calf and Achilles)': ['Dynamic Stretch','calves','Wall','Keep the back heel down for the calf, then gently bend the back knee for the Achilles.','hold',true],
  'Shoulders against wall / lean into': ['Dynamic Stretch','delts','Wall','Keep the shoulder relaxed and use a gentle, pain-free range.','hold',true],
  'Hollow Body Raise': ['Core and stability','core','Bodyweight','Lift shoulders and bent legs only while the low back stays supported.','reps',true],
  'Staggered Sit Ups': ['Core and stability','core','Bodyweight','Keep both feet grounded, curl without pulling the neck, and lower slowly.','reps',true],
  'Windshield Wipers': ['Core and stability','obliques','Bodyweight','Use a small side-to-side range and keep shoulders on the floor.','reps',true],
  'Russian Twists': ['Core and stability','obliques','Bodyweight','Keep feet supported and rotate a small amount through the rib cage.','reps',true],
  'Plank Leg Drops': ['Core and stability','core','Bodyweight','Move one leg a short distance while keeping hips steady.','reps',true],
  'Battle Rope!': ['Upper-body strength','delts','Battle rope','Use smooth alternating waves and stop before posture or shoulder comfort changes.','hold',false],
  'Curtsey Squats': ['Single-leg strength','glutes','Bodyweight','Step diagonally behind with a shallow, controlled range and front foot planted.','reps',true],
  'Jumping Lunges': ['Sport-specific athleticism','glutes','Clear movement area','Start with split squats; add a small jump only after balanced landings are consistent.','power',false],
  'Chest Flys': ['Upper-body strength','chest','Light dumbbells or chest-fly machine','Keep elbows softly bent and lower only as far as the shoulders feel comfortable.','reps',false],
  'Calf Raises 3 Ways!': ['Single-leg strength','calves','Bodyweight and support','Rise and lower slowly; use only foot angles that remain comfortable.','reps',true],
  'Line Hops': ['Speed and agility','calves','Clear movement area','Use low two-foot hops and quiet, controlled contacts.','power',false],
  'Single Leg Line Hops': ['Speed and agility','calves','Clear movement area','Hop a short distance and pause to balance before the next contact.','power',false],
  'Pogo Jumps': ['Sport-specific athleticism','calves','Clear movement area','Use low, quick contacts and stop when landings get loud.','power',false],
  'First Step Drill': ['Speed and agility','glutes','Clear running lane','Use the stance already taught, accelerate through a short marker, then slow down safely.','speed',false],
  'Over the shoulder runs': ['Speed and agility','calves','Clear running lane','Use a clear straight path and controlled pace while checking the target over one shoulder.','speed',false],
  'Heel Walks': ['Dynamic Stretch','calves','Wall or rail for support','Lift the toes and take short steps while balanced on the heels.','reps',true],
  'Calf Raise in Lunge': ['Single-leg strength','calves','Bodyweight and support','Use a short split stance and lift the back heel with control.','reps',true],
  'Flutter Kicks 15,20,30 seconds': ['Core and stability','core','Bodyweight','Keep ribs down and shorten the kick if the low back arches.','hold',true],
  'Hollow Body Hold': ['Core and stability','core','Bodyweight','Keep the lower back gently down. Bend the knees to shorten the lever.','hold',true],
  'Heel Taps': ['Core and stability','core','Bodyweight','Keep the pelvis still and alternate controlled taps.','reps',true],
  'Planks': ['Core and stability','core','Bodyweight','Breathe while keeping ribs and pelvis stacked.','hold',true],
  'Dumbbell RDL Single Leg': ['Single-leg strength','hamstrings','Dumbbell or kettlebell','Reach the trailing heel back and keep the pelvis level.','reps',false],
  'Reverse Lunge to Knee Up': ['Single-leg strength','glutes','Bodyweight','Push through the front foot and finish balanced before resetting.','reps',true],
  'Lat Pulldowns': ['Upper-body strength','back','Cable','Bring elbows down without leaning back to finish the pull.','reps',false],
  'Single Arm Lat Pulldowns': ['Upper-body strength','back','Cable','Keep the torso steady as the elbow moves toward the ribs.','reps',false],
  'Close Grip Lat Pulldowns': ['Upper-body strength','back','Cable','Let the shoulder blades move and avoid jerking the handle.','reps',false],
  'Face Pulls': ['Upper-body strength','back','Cable','Pull the rope toward the face with control and avoid shrugging.','reps',false],
  'Resistance Band Back Flys': ['Upper-body strength','back','Band','Open the arms without arching or shrugging.','reps',false],
  'Farmers Carries': ['Core and stability','core','Dumbbell or kettlebell','Walk tall and keep the load quiet at your sides.','carry',false],
  'Lateral Bounds': ['Sport-specific athleticism','glutes','Clear movement area','Push sideways and stick the landing before repeating.','power',false],
  'Pogo Hops': ['Sport-specific athleticism','calves','Clear movement area','Use low, quick contacts and stop before landing quality drops.','power',false],
  'Box Jumps': ['Sport-specific athleticism','glutes','Stable plyometric box','Land quietly on a suitable box, then step down and reset.','power',false],
  '5-10-5 Drill': ['Speed and agility','glutes','Cones and clear lane','Brake before the line, control the plant, then drive out.','speed',false],
};

// Standard movements with a clear, specific athlete guide can be used for
// self-built drafts. Unclear GRIT-only names remain coach-demonstration first.
const documentedStandard = new Set([
  'Pigeon Pose','Flexor Slow Lunge forward','Speed stretch (Calf and Achilles)','Shoulders against wall / lean into',
  'Hollow Body Raise','Staggered Sit Ups','Windshield Wipers','Russian Twists','Plank Leg Drops',
  'Trap Bar B Stance Deadlift','Battle Rope!','Curtsey Squats','Front Squats','Jumping Lunges','Chest Flys',
  'Trap Bar Squats','Calf Raises 3 Ways!','U-Drill','Line Hops','Single Leg Line Hops','Pogo Jumps',
  'First Step Drill','Over the shoulder runs','Single Leg Hop Ups','Heel Walks','Calf Raise in Lunge',
]);

const defaultAnatomy = {'Dynamic Stretch':'hipflexors', Core:'core', 'Main Lift':'', Agility:''};

export const coachCategories = Object.keys(groups);
export const coachExercises = Object.entries(groups).flatMap(([category,names]) => names.map(name => {
  const standard = Object.hasOwn(confirmed,name) ? confirmed[name] : null;
  const hasAthleteGuide = Boolean(standard) || documentedStandard.has(name);
  const [trainingCategory,anatomy,equipment,cue,dose,home] = standard ||
    ['',defaultAnatomy[category],'Coach to confirm','Review the setup and coaching cues before prescribing.','',false];
  return {
    name, category: trainingCategory || category, vaultCategory:category, anatomy, equipment, cue, dose, home,
    sport:'GRIT coach vault', level:hasAthleteGuide ? 'Coach assessment' : 'Coach review required',
    source:'Coach vault', reviewRequired:!hasAthleteGuide,
  };
}));
