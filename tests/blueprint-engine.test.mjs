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
