import {assessmentScores} from './turf-assessment-engine.js?v=2';
const fields=[['shuttleLeft','shuttleRight'],['boundLeft','boundRight','boundQuality'],['hopLeft','hopRight','flowRating'],['reactiveTouches','reactivePosture'],['burstTime','shinAngle'],['hipVariant','hipA','hipALeft','hipARight','hipBVariant','hipLeft','hipRight'],['ladderTime','ladderErrors','ladderPosture']];
const columns=['test_1_shuttle_json','test_2_bound_json','test_3_hop_json','test_4_reactive_json','test_5_burst_json','test_6_hip_json','test_7_ladder_json'];
async function checked(query){const {data,error}=await query;if(error)throw error;return data}
export function createAssessmentStore({db,athleteId,coachId,age,existing=null}) {
 if(!db||!athleteId||!coachId)throw new Error('Choose a roster athlete');
 if(age!==undefined&&age!==null&&(!Number.isInteger(Number(age))||Number(age)<1||Number(age)>120))throw new Error('Enter a valid age');
 if(existing&&(existing.athlete_id!==athleteId||existing.coach_id!==coachId||existing.status!=='draft'))throw new Error('Invalid assessment draft');
 let id=existing?.id||null,clips={...(existing?.test_videos_json||{})},queue=Promise.resolve();
 const serial=operation=>{const next=queue.then(operation);queue=next.catch(()=>{});return next};
 const ensure=async()=>{if(id)return id;const row=await checked(db.from('turf_assessments').insert({athlete_id:athleteId,coach_id:coachId,age_at_assessment:age?Number(age):null}).select('id').single());id=row.id;return id};
 return {
  save:payload=>serial(async()=>{const assessmentId=await ensure(),result=assessmentScores(payload.tests,payload.rubric);const update={rubric_json:payload.rubric,scoring_version:payload.scoringVersion,pillar_scores_json:result.scores,priority_weak_pillars_json:result.priorities,diagnostic_overview_text:payload.overview||'',updated_at:new Date().toISOString()};columns.forEach((column,i)=>{update[column]=Object.fromEntries(fields[i].map(key=>[key,payload.tests[key]??'']))});await checked(db.from('turf_assessments').update(update).eq('id',assessmentId).eq('athlete_id',athleteId).eq('status','draft').select('id').single());return assessmentId}),
  video:(test,blob)=>serial(async()=>{if(!Number.isInteger(test)||test<0||test>6||!blob?.size)throw new Error('Invalid video');const mime=String(blob.type||'').split(';')[0];if(!['video/mp4','video/webm'].includes(mime)||blob.size>52428800)throw new Error('Use an MP4 or WebM video under 50 MB');const assessmentId=await ensure(),path=`${athleteId}/${assessmentId}/${crypto.randomUUID()}.${mime==='video/mp4'?'mp4':'webm'}`,bucket=db.storage.from('grit-turf-assessment-video');await checked(bucket.upload(path,blob,{contentType:mime,upsert:false}));const next={...clips,[String(test+1)]:path};try{await checked(db.from('turf_assessments').update({test_videos_json:next}).eq('id',assessmentId).eq('athlete_id',athleteId).eq('status','draft').select('id').single())}catch(error){try{await bucket.remove([path])}catch{}throw error}const old=clips[String(test+1)];clips=next;if(old)try{await bucket.remove([old])}catch{/* retain the new clip if old-file cleanup fails */}return path}),
  get id(){return id}
 };
}
