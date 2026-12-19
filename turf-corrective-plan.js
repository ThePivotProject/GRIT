// Suggestions only: a qualified coach must review suitability, space and dosage.
// Each movement name is matched against the existing exercise library.
const options={
 agility:[['Lateral shuffle','3 × 15 sec · stay balanced'],['Shuffle to stick','3 × 3 each way · pause the plant'],['A-march','2 × 15 yd · controlled rhythm']],
 stability:[['Single-leg balance','3 × 20 sec each · steady pelvis'],['Lateral lunge','3 × 6 each · 3-sec lowering'],['Single-leg glute bridge','2 × 8 each · level hips']],
 flow:[['Pogo hop','3 × 10 · quiet, springy contacts'],['A-skip','3 × 15 yd · relaxed rhythm'],['Single-leg hinge reach','2 × 6 each · slow return']],
 symmetry:[['Deceleration stick','3 × 3 each side · hold two seconds'],['Lateral bound and stick','3 × 3 each side · land with control'],['Supported split squat','2 × 6 each · 3-sec lowering']]
};
export function suggestCorrectivePlan(priorities,exerciseLibrary,{type='outside_3day',minutes=30}={}){
 if(!Array.isArray(priorities)||priorities.length!==2||new Set(priorities).size!==2||priorities.some(p=>!options[p]))throw new Error('Choose two distinct growth pillars');
 if(!['outside_3day','single'].includes(type)||![30,45,60].includes(minutes))throw new Error('Choose a valid plan type and duration');
 const pool=priorities.map(p=>options[p].filter(([name])=>exerciseLibrary.some(e=>e.name===name&&!e.reviewRequired)).map(([name,prescription])=>({name,prescription,pillar:p})));
 if(pool.some(group=>group.length<2))throw new Error('The exercise library is missing reviewed movements for this plan');
 const days=Array.from({length:type==='single'?1:3},(_,i)=>({day:i+1,minutes,targets:[...priorities],warmup_minutes:5,practice_minutes:minutes-10,cooldown_minutes:5,items:[pool[0][i%pool[0].length],pool[1][i%pool[1].length],pool[0][(i+1)%pool[0].length],pool[1][(i+1)%pool[1].length]].map(item=>({...item})),guidance:'Use the allotted practice time for quality sets, rest and coach-selected repetitions. Stop for pain or loss of control.'}));
 return {type,minutes,days};
}
