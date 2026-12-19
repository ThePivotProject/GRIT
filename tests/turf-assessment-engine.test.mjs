import test from 'node:test';
import assert from 'node:assert/strict';
import {assessmentScores,symmetry} from '../turf-assessment-engine.js';
const input={shuttleLeft:5,shuttleRight:5.2,boundLeft:40,boundRight:36,boundQuality:'clean',hopLeft:100,hopRight:89,flowRating:4,reactiveTouches:10,hipVariant:'switches',hipA:'strong',hipBVariant:'airplane',hipLeft:4,hipRight:5,ladderTime:10,ladderErrors:3,ladderPosture:'clean'};
test('computes real error count and flags asymmetry',()=>{const x=assessmentScores(input);assert.ok(x.shuttleFlag);assert.equal(x.hopSymmetry,89);assert.equal(x.hopFlag,true);assert.equal(x.adjustedLadderTime,10.75);assert.equal(x.priorities.length,2)});
test('missing tests never become priority scores',()=>{const x=assessmentScores({...input,hopRight:''});assert.equal(x.scores.symmetry,null);assert.deepEqual(x.priorities,[]);assert.equal(symmetry(0,4),null)});
test('coach can change rubric anchors and invalid rubrics fail',()=>{assert.notEqual(assessmentScores(input).scores.agility,assessmentScores(input,{reactiveTarget:30,ladderFastSeconds:8,ladderSlowSeconds:30,shuttleGapLimit:.5}).scores.agility);assert.throws(()=>assessmentScores(input,{reactiveTarget:1,ladderFastSeconds:30,ladderSlowSeconds:8,shuttleGapLimit:.5}))});

test('flexor variant requires separate left and right observations',()=>{const incomplete=assessmentScores({...input,hipVariant:'flexor',hipALeft:'strong'});assert.equal(incomplete.scores.stability,null);const complete=assessmentScores({...input,hipVariant:'flexor',hipALeft:'strong',hipARight:'slight'});assert.notEqual(complete.scores.stability,null)});

test('retests compare matching rubrics and only award transitions in preview',async()=>{
 const {retestPreview,DEFAULT_RUBRIC}=await import('../turf-assessment-engine.js');
 const previous={tests:{...input,ladderErrors:2,ladderPosture:'heavy',boundQuality:'valgus',hipVariant:'switches',hipBVariant:'airplane'},rubric:DEFAULT_RUBRIC,scoringVersion:'v1'};
 const current={...previous,tests:{...previous.tests,ladderErrors:0,ladderPosture:'clean',ladderTime:9,boundQuality:'clean'}};
 const result=retestPreview(previous,current,['locked_in_stick']);assert.ok(result.prs.includes('Adjusted ladder'));assert.ok(result.badges.some(b=>b.code==='clean_feet_mastered'));assert.ok(!result.badges.some(b=>b.code==='locked_in_stick'));
 assert.equal(retestPreview(previous,{...current,rubric:{...DEFAULT_RUBRIC,reactiveTarget:40}}).comparable,false);
});

test('null errors are missing, not a zero-error ladder',()=>{const x=assessmentScores({...input,ladderErrors:null});assert.equal(x.adjustedLadderTime,null);assert.equal(x.scores.agility,null)});

test('hip variants must be selected before stability is scored',()=>{assert.equal(assessmentScores({...input,hipVariant:''}).scores.stability,null);assert.equal(assessmentScores({...input,hipBVariant:''}).scores.stability,null)});

test('provisional rounding is stable at decimal half points',()=>{const t={...input,shuttleLeft:'5',shuttleRight:'5.2'};assert.equal(assessmentScores(t).scores.symmetry,75)});

test('overview uses both priorities and remains provisional',async()=>{const {assessmentOverview}=await import('../turf-assessment-engine.js');const result=assessmentScores(input),text=assessmentOverview(result);for(const key of result.priorities)assert.ok(text.toLowerCase().includes(({agility:'agility & foot quickness',stability:'single-leg & hip stability',flow:'body flow & elastic rhythm',symmetry:'change-of-direction symmetry'})[key]));assert.equal(assessmentOverview({priorities:[]}), '');});
