import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEnrollmentFlow} from '../enrollment-flow.mjs';
const athlete = {id:'12345678-1234-1234-1234-123456789abc',name:'Sample'};
function stub(){const calls=[];return {calls,search:async()=>[athlete],requestVerification:async(id)=>calls.push(['request',id]),verifyEmailCode:async(id,code)=>({enrollment_token:code==='123456'?'verified-token':''}),setPin:async(...args)=>{calls.push(['set',...args]);return {ok:true}}};}
test('requires successful verification before allowing PIN setup',async()=>{const api=stub(),flow=createEnrollmentFlow(api);flow.select(athlete);await assert.rejects(flow.setPin('1234','1234'),/follow each step/);await flow.requestVerification();await assert.rejects(flow.verifyCode('wrong'),/could not/);assert.equal(flow.stage,'verify');await flow.verifyCode('123456');await assert.rejects(flow.setPin('1234','0000'),/match/);await flow.setPin('0123','0123');assert.equal(flow.stage,'complete');assert.deepEqual(api.calls[1],['set',athlete.id,'verified-token','0123']);});
test('reset clears the selected athlete and returns to search',()=>{const flow=createEnrollmentFlow(stub());flow.select(athlete);flow.reset();assert.equal(flow.stage,'search');assert.equal(flow.selectedAthlete,null);});
