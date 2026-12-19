// Coach-adjustable coaching aids, not validated age norms or medical diagnoses.
export const PILLARS = Object.freeze({agility:'Agility & Foot Quickness',stability:'Single-Leg & Hip Stability',flow:'Body Flow & Elastic Rhythm',symmetry:'Change-of-Direction Symmetry'});
export const DEFAULT_RUBRIC = Object.freeze({reactiveTarget:20, ladderFastSeconds:8, ladderSlowSeconds:30, shuttleGapLimit:0.5});
const clamp = n => Math.max(0,Math.min(100,n));
const mean = values => Math.round(values.reduce((a,b)=>a+b,0)/values.length+1e-9);
const positive = n => Number.isFinite(Number(n)) && String(n).trim()!=='' && Number(n)>0;
const scoreChoice = (value,choices) => Object.hasOwn(choices,value)?choices[value]:null;
export function symmetry(left,right) { return positive(left)&&positive(right)?100*Math.min(Number(left),Number(right))/Math.max(Number(left),Number(right)):null; }
export function assessmentScores(t,r=DEFAULT_RUBRIC) {
 const a=Number(r.reactiveTarget),fast=Number(r.ladderFastSeconds),slow=Number(r.ladderSlowSeconds),gapLimit=Number(r.shuttleGapLimit);
 if(!positive(a)||!positive(fast)||!positive(slow)||slow<=fast||!positive(gapLimit))throw new Error('Invalid rubric anchors');
 const hop=symmetry(t.hopLeft,t.hopRight),bound=symmetry(t.boundLeft,t.boundRight);
 const gap=positive(t.shuttleLeft)&&positive(t.shuttleRight)?Math.abs(Number(t.shuttleLeft)-Number(t.shuttleRight)):null;
 const touches=Number(t.ladderErrors),raw=Number(t.ladderTime);
 const adjusted=positive(t.ladderTime)&&t.ladderErrors!=null&&Number.isInteger(touches)&&touches>=0&&String(t.ladderErrors).trim()!==''?raw+touches*0.25:null;
 const reactive=String(t.reactiveTouches??'').trim()!==''&&Number.isFinite(Number(t.reactiveTouches))&&Number(t.reactiveTouches)>=0?clamp(Number(t.reactiveTouches)/a*100):null;
 const ladder=adjusted===null?null:clamp((slow-adjusted)/(slow-fast)*100);
 const posture=scoreChoice(t.ladderPosture,{clean:100,transition:50,heavy:35});
 const stick=scoreChoice(t.boundQuality,{clean:100,valgus:35,hop:40});
 const hipChoices={strong:100,slight:65,restricted:30};
 const hipA=t.hipVariant==='flexor' ? (scoreChoice(t.hipALeft,hipChoices)===null||scoreChoice(t.hipARight,hipChoices)===null?null:mean([scoreChoice(t.hipALeft,hipChoices),scoreChoice(t.hipARight,hipChoices)])) : t.hipVariant==='switches'?scoreChoice(t.hipA,hipChoices):null;
 const hipLeft=Number(t.hipLeft),hipRight=Number(t.hipRight);
 const hipB=['airplane','gate'].includes(t.hipBVariant)&&Number.isInteger(hipLeft)&&Number.isInteger(hipRight)&&hipLeft>=1&&hipLeft<=5&&hipRight>=1&&hipRight<=5?(hipLeft+hipRight)*10:null;
 const flow=Number.isInteger(Number(t.flowRating))&&Number(t.flowRating)>=1&&Number(t.flowRating)<=5?Number(t.flowRating)*20:null;
 const combine=xs=>xs.some(x=>x===null)?null:mean(xs);
 const scores={agility:combine([reactive,ladder]),stability:combine([bound,stick,hipA,hipB]),flow:combine([hop,flow,posture]),symmetry:combine([gap===null?null:clamp(100-gap/gapLimit*100),hop])};
 const priorities=Object.values(scores).some(x=>x===null)?[]:Object.keys(scores).sort((x,y)=>scores[x]-scores[y]||x.localeCompare(y)).slice(0,2);
 return {scores,priorities,shuttleGap:gap,shuttleFlag:gap===null?null:gap>0.18,hopSymmetry:hop,hopFlag:hop===null?null:hop<90,adjustedLadderTime:adjusted};
}

// Compare only like-for-like observations; publishing and deduplication belong
// in the server transaction, not in this preview calculation.
export function retestPreview(previous,current,earned=[]) {
 const old=assessmentScores(previous.tests,previous.rubric),now=assessmentScores(current.tests,current.rubric);
 const comparable=JSON.stringify(Object.entries(previous.rubric).sort())===JSON.stringify(Object.entries(current.rubric).sort()) && previous.scoringVersion===current.scoringVersion;
 const hipComparable=previous.tests.hipVariant===current.tests.hipVariant&&previous.tests.hipBVariant===current.tests.hipBVariant;
 const comparablePillar=k=>comparable&&(k!=='stability'||hipComparable);
 const improvements=old.priorities.filter(p=>comparablePillar(p)&&now.scores[p]!==null&&old.scores[p]!==null&&now.scores[p]-old.scores[p]>=10);
 const p=previous.tests,n=current.tests,prs=[];
 const faster=key=>positive(p[key])&&positive(n[key])&&Number(n[key])<Number(p[key]);
 const farther=key=>positive(p[key])&&positive(n[key])&&Number(n[key])>Number(p[key]);
 // One award per test, even if both sides improve during the same retest.
 if(faster('shuttleLeft')||faster('shuttleRight'))prs.push('5-10-5 shuttle');
 if(old.adjustedLadderTime!==null&&now.adjustedLadderTime!==null&&now.adjustedLadderTime<old.adjustedLadderTime)prs.push('Adjusted ladder');
 if(farther('boundLeft')||farther('boundRight'))prs.push('Clean bound');
 if(p.hipBVariant===n.hipBVariant&&p.hipBVariant&&['hipLeft','hipRight'].some(key=>Number.isInteger(Number(p[key]))&&Number.isInteger(Number(n[key]))&&Number(p[key])>=1&&Number(n[key])>Number(p[key])&&Number(n[key])<=5))prs.push('Hip control');
 const badges=[];const add=(code,eligible,xp)=>{if(eligible&&!earned.includes(code))badges.push({code,xp})};
 add('weak_link_broken',old.priorities.some(k=>comparablePillar(k)&&now.scores[k]!==null&&now.scores[k]-old.scores[k]>=15),150);
 add('locked_in_stick',['valgus','hop'].includes(p.boundQuality)&&n.boundQuality==='clean',75);
 add('clean_feet_mastered',n.ladderErrors!=null&&String(n.ladderErrors).trim()!==''&&Number(n.ladderErrors)===0&&n.ladderPosture==='clean'&&positive(n.ladderTime),75);
 const hipAStrong=n.hipVariant==='flexor'?n.hipALeft==='strong'&&n.hipARight==='strong':n.hipA==='strong';
 const hipBefore=p.hipVariant==='flexor'?p.hipALeft==='strong'&&p.hipARight==='strong':p.hipA==='strong';
 const hipBStrong=Number(n.hipLeft)>=4&&Number(n.hipLeft)<=5&&Number(n.hipRight)>=4&&Number(n.hipRight)<=5;
 const hipBeforeStrong=Number(p.hipLeft)>=4&&Number(p.hipRight)>=4;
 add('hip_command_earned',p.hipVariant===n.hipVariant&&p.hipBVariant===n.hipBVariant&&!!n.hipBVariant&&hipAStrong&&hipBStrong&&(!hipBefore||!hipBeforeStrong),75);
 add('symmetry_unlocked',(old.shuttleGap!==null&&old.shuttleGap>0.18&&now.shuttleGap!==null&&now.shuttleGap<0.15)||(old.hopSymmetry!==null&&old.hopSymmetry<90&&now.hopSymmetry!==null&&now.hopSymmetry>=92),75);
 return {comparable,improvements,prs,badges,previewXP:improvements.length*150+prs.length*100+badges.reduce((total,b)=>total+b.xp,0)};
}

// Editable coaching language; these provisional scores are not a diagnosis.
export function assessmentOverview(result) {
 if(!result||result.priorities?.length!==2)return '';
 const strengths=Object.keys(result.scores).filter(k=>!result.priorities.includes(k)).sort((a,b)=>result.scores[b]-result.scores[a]).map(k=>PILLARS[k].toLowerCase());
 const focuses=result.priorities.map(k=>PILLARS[k].toLowerCase());
 return `You already show a foundation in ${strengths.join(' and ')}. We will build ${focuses.join(' and ')} with controlled landings, steady hips and intentional footwork. Your coach will adjust the work as your movement develops.`;
}
