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

const defaultAnatomy = {'Dynamic Stretch':'hipflexors', Core:'core', 'Main Lift':'', Agility:''};

export const coachCategories = Object.keys(groups);
export const coachExercises = Object.entries(groups).flatMap(([category,names]) => names.map(name => {
  const standard = Object.hasOwn(confirmed,name) ? confirmed[name] : null;
  const [trainingCategory,anatomy,equipment,cue,dose,home] = standard ||
    ['',defaultAnatomy[category],'Coach to confirm','Review the setup and coaching cues before prescribing.','',false];
  return {
    name, category: trainingCategory || category, vaultCategory:category, anatomy, equipment, cue, dose, home,
    sport:'GRIT coach vault', level:standard ? 'Coach assessment' : 'Coach review required',
    source:'Coach vault', reviewRequired:!standard,
  };
}));
