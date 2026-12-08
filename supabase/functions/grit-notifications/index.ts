import { createClient } from 'npm:@supabase/supabase-js@2.87.1';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const site = 'https://thepivotproject.github.io';
const subject = 'https://thepivotproject.github.io/GRIT/';
const clientOptions = {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const admin = createClient(url,serviceKey,clientOptions);
const encoder = new TextEncoder();
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const allowedPushHosts = new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','web.push.apple.com']);
const headers = {
  'Access-Control-Allow-Origin':site,
  'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'no-store',
};
const respond = (data:Record<string,unknown>, status=200) => Response.json(data,{status,headers});
const b64url = (input:Uint8Array) => btoa(String.fromCharCode(...input)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fromB64url = (value:string) => {
  const base=value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4);
  return Uint8Array.from(atob(base),char=>char.charCodeAt(0));
};
const concat = (...parts:Uint8Array[]) => {
  const output=new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));
  let offset=0; for(const part of parts){output.set(part,offset);offset+=part.length;} return output;
};
const hmac = async(keyBytes:Uint8Array,data:Uint8Array) => {
  const key=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',key,data));
};
const hkdfExpand = async(prk:Uint8Array,info:Uint8Array,length:number) => {
  let previous=new Uint8Array(), output=new Uint8Array(), counter=1;
  while(output.length<length){
    previous=await hmac(prk,concat(previous,info,new Uint8Array([counter++])));
    output=concat(output,previous);
  }
  return output.slice(0,length);
};
const publicRaw = (jwk:JsonWebKey) => concat(new Uint8Array([4]),fromB64url(jwk.x!),fromB64url(jwk.y!));

async function vapidRecord() {
  const {data,error}=await admin.from('grit_push_vapid').select('public_key,private_jwk').eq('id',true).maybeSingle();
  if(error) throw error;
  if(data) return data;
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const publicJwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
  const privateJwk=await crypto.subtle.exportKey('jwk',pair.privateKey);
  const public_key=b64url(publicRaw(publicJwk));
  const {error:insertError}=await admin.from('grit_push_vapid').upsert({id:true,public_key,private_jwk:privateJwk},{onConflict:'id',ignoreDuplicates:true});
  if(insertError) throw insertError;
  const {data:stored,error:readError}=await admin.from('grit_push_vapid').select('public_key,private_jwk').eq('id',true).single();
  if(readError||!stored) throw readError||new Error('Push signing key is unavailable');
  return stored;
}
async function vapidToken(endpoint:string,record:{public_key:string;private_jwk:JsonWebKey}) {
  const header=b64url(encoder.encode(JSON.stringify({typ:'JWT',alg:'ES256'})));
  const payload=b64url(encoder.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200,sub:subject})));
  const unsigned=`${header}.${payload}`;
  const key=await crypto.subtle.importKey('jwk',record.private_jwk,{name:'ECDSA',namedCurve:'P-256',hash:'SHA-256'},false,['sign']);
  const signature=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,encoder.encode(unsigned)));
  return `${unsigned}.${b64url(signature)}`;
}
async function encryptPayload(subscription:{p256dh:string;auth_key:string},payload:Uint8Array) {
  const userPublic=fromB64url(subscription.p256dh), auth=fromB64url(subscription.auth_key);
  const userKey=await crypto.subtle.importKey('raw',userPublic,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const ephemeral=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:userKey},ephemeral.privateKey,256));
  const ephemeralJwk=await crypto.subtle.exportKey('jwk',ephemeral.publicKey);
  const ephemeralPublic=publicRaw(ephemeralJwk);
  const prkKey=await hmac(auth,shared);
  const keyInfo=concat(encoder.encode('WebPush: info\0'),userPublic,ephemeralPublic);
  const inputKey=await hkdfExpand(prkKey,keyInfo,32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const prk=await hmac(salt,inputKey);
  const cek=await hkdfExpand(prk,encoder.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdfExpand(prk,encoder.encode('Content-Encoding: nonce\0'),12);
  const aes=await crypto.subtle.importKey('raw',cek,{name:'AES-GCM'},false,['encrypt']);
  const padded=concat(payload,new Uint8Array([2]));
  const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,tagLength:128},aes,padded));
  const recordSize=new Uint8Array([0,0,16,0]);
  return concat(salt,recordSize,new Uint8Array([ephemeralPublic.length]),ephemeralPublic,ciphertext);
}
async function sendPush(subscription:{endpoint:string;p256dh:string;auth_key:string},payload:Uint8Array,vapid:{public_key:string;private_jwk:JsonWebKey}) {
  const endpoint=new URL(subscription.endpoint);
  if(endpoint.protocol!=='https:'||!allowedPushHosts.has(endpoint.hostname)) throw new Error('Unsupported push service endpoint');
  const token=await vapidToken(subscription.endpoint,vapid);
  const body=await encryptPayload(subscription,payload);
  return fetch(endpoint,{method:'POST',headers:{
    Authorization:`vapid t=${token}, k=${vapid.public_key}`,
    TTL:'86400','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',
  },body,signal:AbortSignal.timeout(10000)});
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers});
  if(req.method!=='POST') return respond({error:'invalid_method'},405);
  if(req.headers.get('origin')&&req.headers.get('origin')!==site) return respond({error:'origin_not_allowed'},403);
  try {
    const raw=await req.text();
    if(raw.length>12000) return respond({error:'request_too_large'},413);
    const input=JSON.parse(raw);
    const jwt=req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if(!jwt) return respond({error:'unauthorized'},401);
    const {data:{user},error:authError}=await admin.auth.getUser(jwt);
    if(authError||!user) return respond({error:'unauthorized'},401);
    if(input.action==='public-key') {
      if(user.app_metadata?.grit_pin_family!==true) return respond({error:'family_only'},403);
      const {data:access,error:accessError}=await admin.from('grit_access').select('athlete_id').eq('user_id',user.id).eq('role','family').limit(1);
      if(accessError||!access?.length) return respond({error:'no_family_access'},403);
      const vapid=await vapidRecord();
      return respond({public_key:vapid.public_key});
    }
    if(input.action!=='send'||user.app_metadata?.role!=='coach') return respond({error:'unauthorized'},403);
    if(typeof input.athlete_id!=='string'||!uuid.test(input.athlete_id)) return respond({error:'invalid_athlete'},400);
    const classification=typeof input.classification==='string'?input.classification.trim().toLowerCase():'';
    if(!['urgent','news'].includes(classification)) return respond({error:'notification_classification_required'},400);
    const rawTitle=typeof input.title==='string'?input.title.trim():'';
    const title=`[${classification.toUpperCase()}] ${rawTitle}`;
    const body=typeof input.body==='string'?input.body.trim():'';
    if(!rawTitle||title.length>100||!body||body.length>300) return respond({error:'invalid_message'},400);
    const {data:athlete,error:athleteError}=await admin.from('grit_athletes').select('id').eq('id',input.athlete_id).eq('coach_id',user.id).maybeSingle();
    if(athleteError||!athlete) return respond({error:'athlete_not_found'},404);
    const {data:families,error:familyError}=await admin.from('grit_access').select('user_id').eq('athlete_id',athlete.id).eq('role','family');
    if(familyError) throw familyError;
    const {data:notification,error:insertError}=await admin.from('grit_notifications').insert({coach_id:user.id,athlete_id:athlete.id,title,body}).select('id').single();
    if(insertError) throw insertError;
    const familyIds=[...new Set((families||[]).map(item=>item.user_id))];
    if(!familyIds.length) return respond({saved:true,family_count:0,devices_sent:0,notification_id:notification.id});
    const {data:subscriptions,error:subscriptionError}=await admin.from('grit_push_subscriptions')
      .select('user_id,endpoint,p256dh,auth_key').in('user_id',familyIds);
    if(subscriptionError) throw subscriptionError;
    const vapid=await vapidRecord();
    const payload=encoder.encode(JSON.stringify({title,body,tag:`grit-${notification.id}`}));
    let devices_sent=0;
    for(const subscription of subscriptions||[]) {
      try {
        const result=await sendPush(subscription,payload,vapid);
        if(result.ok) devices_sent++;
        else if(result.status===404||result.status===410) await admin.from('grit_push_subscriptions').delete().eq('endpoint',subscription.endpoint);
      } catch(error) { console.error('Push delivery failed',String(error)); }
    }
    return respond({saved:true,classification,family_count:familyIds.length,devices_sent,notification_id:notification.id});
  } catch(error) {
    console.error('GRIT notification error',String(error));
    return respond({error:'notification_unavailable'},503);
  }
});
