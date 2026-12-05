// Each entry maps a region to a movement-specific contribution and a cue.
// Compensation examples describe observable patterns, not strength tests.
export const sportAnatomy = {
  softball: {
    title:'Softball',
    movements: {
      pitching: {
        title:'Windmill pitching', phase:'Drive · stride · arm circle · release',
        load:'Build high-intent pitch volume gradually across practices and games. Keep easier throwing days and stop when mechanics deteriorate with fatigue.',
        compensation:'A short stride, early trunk opening or increasing shoulder or low-back effort may appear when leg drive or trunk control fades. Those patterns can also reflect timing and fatigue.',
        roles:[
          ['glutes','Drive-leg hip extension and stride-leg pelvic control','Push the ground away and land in balance.'],
          ['quads','Drive and accept pressure at stride-foot contact','Land with a responsive knee and build pressure through the whole foot.'],
          ['calves','Transfer ground force through the drive ankle','Let the heel rise as the drive finishes.'],
          ['core','Manage trunk rotation and transfer force into the release','Keep ribs and pelvis connected as your shoulders turn.'],
          ['cuff','Centers the upper arm during the circle and helps control the finish','Keep the arm circle smooth. Build speed only when it stays repeatable.'],
          ['serratus','Supports shoulder-blade movement during the arm circle','Let the shoulder blade move around your ribs.'],
          ['arms','The biceps help manage elbow motion and absorb load after release','Let the arm finish freely through the release.'],
          ['forearms','Support ball control through release','Use enough grip to control the ball while keeping the forearm relaxed.'],
        ],
      },
      hitting: {
        title:'Softball hitting', phase:'Load · stride · turn · contact',
        load:'Alternate full swings with controlled tee work. Add volume or intent in small steps and practice consistent contact before increasing both.',
        compensation:'A drifting lead knee or an arm-dominant swing may accompany poor front-side control or swing timing. Some athletes feel the forearms or low back doing more work.',
        roles:[
          ['glutes','Load the rear hip and stabilize the lead hip through contact','Feel pressure in the back hip, then turn around a stable lead side.'],
          ['adductors','Control the stride and contribute to hip rotation','Keep your stride foot and knee organized as you take weight.'],
          ['quads','Accept and redirect load through the lead leg','Land softly, then firm the front side as you turn.'],
          ['core','Links pelvis and rib cage through the turn','Let your hips and chest sequence around a steady axis.'],
          ['chest','Helps move the upper arm across the body','Let the barrel follow the torso turn.'],
          ['forearms','Control grip and barrel orientation','Hold the handle securely without squeezing early.'],
        ],
      },
      fielding: {
        title:'Softball fielding', phase:'Read · approach · receive · transfer',
        load:'Progress from stationary grounders to reaction drills, lateral ranges and throws. Recover between rapid repetitions and use a predictable surface.',
        compensation:'Standing up early, reaching with the back, or a knee drifting inward can show up when an athlete loses time or control. The low back or knee can feel more taxed.',
        roles:[
          ['quads','Lower and brake into the fielding position','Bend at hips and knees together and keep feet active.'],
          ['glutes','Support lateral movement, hip hinge and braking','Send hips back while staying ready to move forward.'],
          ['adductors','Control the wide base and drive back toward center','Push smoothly from the outside leg after the receive.'],
          ['core','Steadies the trunk while the hands work','Keep the glove ahead of your chest and your torso quiet.'],
          ['forearms','Stabilize glove and ball transfer','Receive softly and bring the ball to the throwing hand.'],
        ],
      },
      catching: {
        title:'Softball catching', phase:'Receive · block · transfer · throw',
        load:'Build time in stance and blocking volume separately. Use protective equipment and alternate stance work with standing recovery.',
        compensation:'Collapsing into one hip, lifting the chest during a block or flicking throws with the arm can accompany tired legs or rushed timing. Hips, knees or low back may feel more loaded.',
        roles:[
          ['quads','Sustain stance and extend the knees during the rise','Keep pressure across the whole foot where your stance allows.'],
          ['glutes','Control the hips in the block and help drive the rise','Move hips and chest together as you come out of the stance.'],
          ['adductors','Manage wide or lateral blocks','Shift the whole body toward the ball.'],
          ['core','Braces the torso for blocks and transfers','Exhale into a firm trunk before you receive the block.'],
          ['cuff','Supports the throwing shoulder during quick transfers','Get the feet and body moving toward the target before accelerating the throw.'],
          ['forearms','Support glove position and transfer','Keep the glove steady and bring the hands together for the transfer.'],
        ],
      },
    },
  },
  baseball: {
    title:'Baseball',
    movements: {
      pitching: {
        title:'Overhand pitching', phase:'Gather · stride · arm action · decelerate',
        load:'Follow age-based pitch count and rest guidance, including combined throwing across teams. Increase intent gradually and avoid pitching through arm pain or unusual fatigue.',
        compensation:'Early trunk rotation or a stride leg that keeps collapsing may accompany timing or load-management problems. The elbow, shoulder or low back may feel like they are working harder.',
        roles:[
          ['glutes','Drive and stabilize the pelvis through stride','Move toward the plate out of the back hip and land under control.'],
          ['quads','Help the stride leg absorb and redirect force','Land under control, then firm the front leg through rotation.'],
          ['core','Transfers torque between pelvis and chest','Let pelvis and chest turn in sequence without forcing separation.'],
          ['cuff','Stabilizes the shoulder as the arm accelerates and slows','Build intensity through an easy throwing progression. Let the arm finish naturally.'],
          ['serratus','Supports shoulder-blade upward rotation','Let the shoulder blade slide around the ribs during arm elevation.'],
          ['back','Helps control the shoulder blade and arm through the throw','Keep the upper back moving with the chest.'],
          ['forearms','Help control wrist and fingers and support the inner elbow','Keep the hand relaxed before delivery and let the ball leave naturally.'],
        ],
      },
      hitting: {
        title:'Baseball hitting', phase:'Gather · load · turn · contact · finish',
        load:'Build swing intent with tee and toss work before adding high-velocity or high-volume rounds. Alternate intense work and recovery.',
        compensation:'Early shoulder pull, a sweeping barrel or falling away after contact can reflect poor timing or an unstable base. Forearms or lower back may feel more taxed.',
        roles:[
          ['glutes','Load the rear hip and stabilize the front side through contact','Sit into the rear hip enough to turn without drifting.'],
          ['adductors','Control stride width and hip rotation','Keep foot pressure organized as your front foot lands.'],
          ['quads','Support a firm lead side and control the finish','Accept the stride with soft knees, then transfer force through the lead leg.'],
          ['core','Links hip and shoulder rotation','Turn around a balanced axis and finish under control.'],
          ['back','Helps guide the arm path as the torso turns','Let the arms follow the torso rather than pulling first.'],
          ['forearms','Steer and stabilize the barrel','Use a comfortable grip and build speed without locking the wrists early.'],
        ],
      },
      fielding: {
        title:'Baseball fielding', phase:'First move · approach · receive · finish',
        load:'Build reaction, lateral braking and throwing volume progressively. Mix forehand, backhand and straight-on reps with adequate rest.',
        compensation:'A high glove, late reach or rigid plant can show up when the approach and braking are rushed. Athletes may notice more strain through the knees, hips or low back.',
        roles:[
          ['calves','Support the first move and ankle stiffness on contact','Stay ready on the balls of the feet without bouncing.'],
          ['glutes','Control hip and knee position while changing direction','Sit into the outside hip when braking.'],
          ['adductors','Stabilize lateral reach and return the body toward center','Bring the center of mass over the plant before pushing away.'],
          ['quads','Brake and support the low receive position','Bend hips and knees as you approach the ball.'],
          ['core','Steadies the trunk while fielding and transitioning to the throw','Keep the torso organized over the feet as the glove moves.'],
        ],
      },
      catching: {
        title:'Baseball catching', phase:'Set · receive · block · pop and throw',
        load:'Build squat exposure, blocking reps and throw volume separately. Use fitting protective equipment and manage catching and pitching workloads together.',
        compensation:'Rising on the toes or letting the trunk fold during the pop may reflect stance depth, fatigue or timing. The calves or low back can feel like they are taking over.',
        roles:[
          ['quads','Control deep knee flexion and extend through the pop','Keep the feet under you so you can rise without pitching forward.'],
          ['glutes','Stabilize hips and contribute to an explosive rise','Push into the ground and come up through the hips.'],
          ['adductors','Control knees and hips in wide receiving and blocking positions','Shift the hips with the body during lateral blocks.'],
          ['core','Links force from the stance to the transfer and throw','Bring the hands to the chest as the feet reposition.'],
          ['cuff','Stabilizes the shoulder during quick throws','Set your feet early and let the torso carry the throw.'],
          ['forearms','Hold glove angle and control the transfer','Receive with soft hands and move the ball to the throwing hand efficiently.'],
        ],
      },
    },
  },
  speed: {
    title:'Speed & agility',
    movements: {
      acceleration: {
        title:'Acceleration', phase:'Projection · push · recover',
        load:'Progress short sprint distances and intent separately. Give enough recovery for repeatable first steps and stop the set if mechanics degrade.',
        compensation:'Popping upright or reaching the foot ahead can reflect difficulty directing force backward or simple timing errors. Calves, hip flexors or low back may feel more taxed.',
        roles:[
          ['glutes','Drive the hip back to project the body forward','Push the ground behind you and rise gradually.'],
          ['quads','Help extend the knee through early ground contacts','Push through the stance leg instead of reaching for the next step.'],
          ['calves','Transmit force through the ankle at push-off','Hit the ground under the body with an active ankle.'],
          ['hipflexors','Bring the swing thigh forward for the next step','Recover the thigh quickly without arching the back.'],
          ['core','Maintains the trunk angle while the limbs cycle','Lean through the whole body and keep ribs over pelvis.'],
        ],
      },
      sprint: {
        title:'Max-speed sprinting', phase:'Front-side recovery · ground contact · rebound',
        load:'Progress exposures to near-max speed gradually with full recovery. Keep the high-speed volume low when introducing a new surface or returning after time away.',
        compensation:'Overstriding, reaching the lower leg forward or arching the low back may reflect timing, stiffness, or fatigue. Athletes may notice extra hamstring or shin effort.',
        roles:[
          ['hamstrings','Slow the lower leg late in swing and assist hip extension at contact','Swing the thigh through and strike near your center of mass.'],
          ['glutes','Contribute to hip extension and pelvic control at contact','Run tall and push down through the stance leg.'],
          ['calves','Store and return elastic energy during short contacts','Think quick, springy contacts underneath you.'],
          ['hipflexors','Recover the thigh forward during swing','Let the knee travel forward without reaching the foot ahead.'],
          ['core','Keeps the pelvis organized as arms and legs alternate','Stay tall with a quiet head and shoulders.'],
        ],
      },
      cutting: {
        title:'Change of direction', phase:'Brake · plant · reaccelerate',
        load:'Learn the cut at controlled speed, then progress entry speed, angle and reactive demands one at a time. Practice both directions on a consistent surface.',
        compensation:'A stiff upright plant or a knee collapsing inward can occur when braking starts late or control drops. The knee, hip or ankle can feel more loaded.',
        roles:[
          ['quads','Absorb braking force as the knee bends','Lower the hips in steps before the plant.'],
          ['glutes','Control the pelvis and support the knee over the foot','Sit into the plant-side hip before pushing away.'],
          ['adductors','Control lateral braking and redirect the body','Load the outside leg without tipping away from the cut.'],
          ['hamstrings','Help manage hip and knee position while braking','Brake with hip and knee bend together.'],
          ['calves','Stabilize the ankle during the plant and transmit force out','Plant with stable foot pressure before the next push.'],
          ['core','Controls the trunk as the base of support shifts','Bring the chest and hips into the new direction together.'],
        ],
      },
    },
  },
};
