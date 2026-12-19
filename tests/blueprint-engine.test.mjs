import test from 'node:test';
import assert from 'node:assert/strict';
import {PERFORMANCE_UNLOCK_BADGES,rankForXP,badgeMatches,parseBlueprintNotes} from '../blueprint-engine.js';

test('catalog has nine unique goal identifiers',()=>{
 assert.equal(PERFORMANCE_UNLOCK_BADGES.length,9);
 assert.equal(new Set(PERFORMANCE_UNLOCK_BADGES.map(x=>x.id)).size,9);
});
test('five rank boundaries and progress are stable',()=>{
 for(const [xp,name] of [[0,'ROOKIE'],[499,'ROOKIE'],[500,'CONTENDER'],[1499,'CONTENDER'],[1500,'COMPETITOR'],[3499,'COMPETITOR'],[3500,'ALL-GRIT'],[6999,'ALL-GRIT'],[7000,'ELITE']])assert.equal(rankForXP(xp).name,name);
 assert.equal(rankForXP(0).progress,0);assert.equal(rankForXP(7000).progress,100);
});
test('coaching shorthand extracts a suggested target, not a measured result',()=>{
 const v=parseBlueprintNotes('14U softball pitcher, strong legs, weak front-leg brace, target +3 MPH pitch velo, 3 outside days 20 min');
 assert.equal(v.sport.toLowerCase(),'softball');assert.equal(v.position.toLowerCase(),'pitcher');assert.equal(v.ageDivision,'14U');assert.equal(v.minutes,20);assert.ok(v.badges.includes('pitch_velo'));assert.ok(v.focuses.includes('Front-leg brace'));
 assert.ok(badgeMatches('5-10-5 planned cut').some(x=>x.id==='agility'));
});

test('spoken athlete name must match one roster member exactly',async()=>{
 const {matchBlueprintAthlete}=await import('../blueprint-engine.js');
 const roster=[{id:'1',display_name:'Jorja Kiley'},{id:'2',display_name:'Jorja King'}];
 assert.equal(matchBlueprintAthlete("Outline Jorja Kiley's GRIT Blueprint",roster).athlete.id,'1');
 assert.equal(matchBlueprintAthlete("Outline Jorja's GRIT Plan",roster).athlete,null);
 assert.equal(matchBlueprintAthlete("Outline Jorja Kiley's GRIT Plan",[...roster,roster[0]]).athlete,null);
 assert.equal(matchBlueprintAthlete('14U softball pitcher',roster).requested,false);
});

test('common training and metric labels map to shared goals',()=>{
 for(const [text,id] of [['Pitch velocity','pitch_velo'],['Hitter velocity','exit_velo'],['10-yard acceleration','first_step'],['Shuffle to stick','agility'],['Vertical jump','vertical'],['Broad jump','broad']])assert.ok(badgeMatches(text).some(b=>b.id===id),text);
});

test('performance leaderboards compare only matching units',async()=>{const {groupPerformanceByUnit}=await import('../blueprint-engine.js');const groups=groupPerformanceByUnit([{name:'A',value:50,unit:'in'},{name:'B',value:2,unit:'m'},{name:'C',value:55,unit:'in'}]);assert.equal(groups.length,2);assert.deepEqual(groups[0].rows.map(r=>r.name),['C','A']);});

test('hip flexor command is not mislabeled as strike-zone command',()=>{assert.ok(!badgeMatches('hip flexor command').some(b=>b.id==='command'));assert.ok(badgeMatches('strike-zone command').some(b=>b.id==='command'));});
