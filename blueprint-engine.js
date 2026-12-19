// Targets are coach-selected ambitions, not predicted or guaranteed outcomes.
export const PERFORMANCE_UNLOCK_BADGES = Object.freeze([
 {id:'pitch_velo',label:'+3 MPH Pitch Velo',short:'+3 MPH Potential',translation:'Pitcher Edge: develop front-leg control and power through release.',keywords:['pitch velo','pitch velocity','pitching velocity','throwing velocity','front-leg brace','front leg brace']},
 {id:'command',label:'+15% Strike-Zone Command',short:'+15% Command',translation:'Late-Inning Control: practice consistent movement and timing.',keywords:['strike-zone','strike zone','pitch command','throwing command','pitch accuracy']},
 {id:'exit_velo',label:'+4 MPH Exit Velo',short:'+4 MPH Exit Velo',translation:"Batter’s Box Power: connect ground force to a powerful swing.",keywords:['exit velo','exit velocity','hitter velocity','bat speed','bat swing speed','hitting power']},
 {id:'first_step',label:'-0.15s First-Step Burst',short:'-0.15s First Step',translation:'Steals & Reads: practice quick starts for offensive and defensive breaks.',keywords:['first-step','first step','acceleration','sprint start','falling start']},
 {id:'dash40',label:'-0.30s 40-Yd Dash',short:'-0.30s 40-Yd',translation:'Game-Breaking Speed: build sprint mechanics and speed.',keywords:['40-yard','40 yard','40-yd','40 yd','40-yard dash','sprint']},
 {id:'agility',label:'-0.25s Pro-Agility (5-10-5)',short:'-0.25s Pro-Agility',translation:'Infield & Court Lock-Down: practice balanced braking and cuts.',keywords:['5-10-5','pro-agility','pro agility','change of direction','lateral cut','shuffle to stick','deceleration stick','45-degree cut','90-degree cut']},
 {id:'vertical',label:'+2.5 in Vertical Jump',short:'+2.5 in Vertical',translation:'Above-the-Rim / Net Dominance: develop elastic ankle action and hip extension.',keywords:['vertical','vertical jump','box jump','squat jump','vertical leap']},
 {id:'broad',label:'+6 in Broad Jump',short:'+6 in Broad Jump',translation:'Mound & Stance Explosion: develop horizontal push from a balanced start.',keywords:['broad jump','horizontal power','horizontal jump']},
 {id:'stamina',label:'+7th-Inning Stamina & Armor',short:'7th-Inning Stamina',translation:'Tournament Durability: build control and conditioning for sustained play.',keywords:['stamina','durability','stability','stabilizer','longevity']},
]);
export const GRIT_RANKS = Object.freeze([
 {name:'ROOKIE',level:1,min:0,max:500,color:'silver'}, {name:'CONTENDER',level:2,min:500,max:1500,color:'green'},
 {name:'COMPETITOR',level:3,min:1500,max:3500,color:'cyan'}, {name:'ALL-GRIT',level:4,min:3500,max:7000,color:'orange'},
 {name:'ELITE',level:5,min:7000,max:null,color:'gold'},
]);
export function rankForXP(value) { const xp=Math.max(0,Math.floor(Number(value)||0));const rank=[...GRIT_RANKS].reverse().find(r=>xp>=r.min);return {...rank,xp,progress:rank.max===null?100:Math.max(0,Math.min(100,(xp-rank.min)*100/(rank.max-rank.min)))}; }
export function badgeMatches(input) { const text=String(input||'').toLowerCase();return PERFORMANCE_UNLOCK_BADGES.filter(b=>b.keywords.some(k=>text.includes(k))); }
export function parseBlueprintNotes(input) { const text=String(input||''); const sport=text.match(/\b(softball|baseball|volleyball|basketball|soccer|football)\b/i)?.[1]||'';const position=text.match(/\b(pitcher|catcher|infielder|outfielder|setter|libero|guard|wing|center|quarterback|receiver|defender)\b/i)?.[1]||'';const age=text.match(/\b(\d{1,2})\s*u\b/i)?.[1];const strengths=[];if(/strong legs|strong lower body/i.test(text))strengths.push('Strong lower body');if(/quad.dominant/i.test(text))strengths.push('Quad-dominant power');const focuses=[];for(const [re,label] of [[/front.leg brace/i,'Front-leg brace'],[/stabili[sz]/i,'Stabilizer strength'],[/adductor/i,'Adductor strength'],[/hip flexor/i,'Hip flexor command'],[/upper.body/i,'Upper-body strength'],[/tempo|slow|intentional/i,'Intentional tempo']])if(re.test(text))focuses.push(label);const duration=text.match(/\b(\d{1,2})\s*min(?:ute)?s?\b/i)?.[1];return {sport,position,ageDivision:age?`${age}U`:'',strengths,focuses,badges:badgeMatches(text).map(b=>b.id),minutes:duration?Number(duration):null}; }
// A spoken name must be an exact, unique match. Never silently select a
// similarly named athlete or switch to a partially matched profile.
export function matchBlueprintAthlete(input, roster) {
 const command=String(input||'').match(/\boutline\s+(.+?)(?:['’]s)\s+grit\s+(?:blueprint|plan)\b/i);
 if(!command)return {requested:false,athlete:null};
 const name=command[1].trim().replace(/\s+/g,' ').toLocaleLowerCase();
 const matches=(roster||[]).filter(p=>String(p.display_name||'').trim().replace(/\s+/g,' ').toLocaleLowerCase()===name);
 return {requested:true,athlete:matches.length===1?matches[0]:null};
}

// Results in different units cannot be ranked against each other.
export function groupPerformanceByUnit(rows, lowerBetter=false) {
 const groups=new Map();
 for(const row of rows||[]){if(row.value===null||row.value===undefined||!Number.isFinite(Number(row.value))||!String(row.unit||'').trim())continue;const unit=String(row.unit).trim();if(!groups.has(unit))groups.set(unit,[]);groups.get(unit).push(row);}
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([unit,values])=>({unit,rows:values.slice().sort((a,b)=>(lowerBetter?Number(a.value)-Number(b.value):Number(b.value)-Number(a.value))||String(a.name||'').localeCompare(String(b.name||'')))}));
}
