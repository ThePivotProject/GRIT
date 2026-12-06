import { createClient } from 'npm:@supabase/supabase-js@2.87.1';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const clientOptions = {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const admin = createClient(url,serviceKey,clientOptions);
const encode = new TextEncoder();
const pepper = crypto.subtle.importKey('raw',encode.encode(serviceKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const hex = (bytes: Uint8Array) => [...bytes].map(value => value.toString(16).padStart(2,'0')).join('');
const hash = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(value))));
const proofFor = async (value: string) => hex(new Uint8Array(await crypto.subtle.sign('HMAC',await pepper,encode.encode(value))));
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const headers = {
  'Access-Control-Allow-Origin':'https://thepivotproject.github.io',
  'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'no-store',
};
const respond = (data: Record<string,unknown>, status = 200) => Response.json(data,{status,headers});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers});
  if (req.method !== 'POST') return respond({state:'invalid'},405);
  try {
    const raw = await req.text();
    if (raw.length > 2048) return respond({state:'invalid'},400);
    const input = JSON.parse(raw);
    const {action} = input;
    if (action === 'issue') {
      const jwt = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
      if (!jwt) return respond({state:'unauthorized'},401);
      const {data:{user:coach},error:authError} = await admin.auth.getUser(jwt);
      if (authError || coach?.app_metadata.role !== 'coach') return respond({state:'unauthorized'},403);
      if (typeof input.athlete !== 'string' || !uuid.test(input.athlete)) return respond({state:'invalid'},400);
      const {data:profile,error:lookupError} = await admin.from('grit_athletes').select('id')
        .eq('id',input.athlete).eq('coach_id',coach.id).maybeSingle();
      if (lookupError || !profile) return respond({state:'unauthorized'},403);
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      const email = hex(crypto.getRandomValues(new Uint8Array(16))) + '@family.grit.invalid';
      const password = await proofFor('auth:' + email);
      const {data:{user:member},error:createError} = await admin.auth.admin.createUser({
        email,password,email_confirm:true,app_metadata:{grit_pin_family:true},
      });
      if (createError || !member) return respond({state:'unavailable'},503);
      const {data:previous,error:issueError} = await admin.rpc('grit_issue_family_pin',{
        coach:coach.id,athlete:profile.id,member:member.id,digest:await hash(token),
      });
      if (issueError) {
        await admin.auth.admin.deleteUser(member.id);
        return respond({state:'unavailable'},503);
      }
      if (previous) await admin.auth.admin.deleteUser(previous);
      return respond({state:'issued',token});
    }
    const {token,pin,confirm} = input;
    if (!['status','setup','login'].includes(action) || typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      return respond({state:'invalid'},400);
    }
    if (action !== 'status' && (typeof pin !== 'string' || !/^\d{4}$/.test(pin) || (action === 'setup' && pin !== confirm))) {
      return respond({state:'format'},400);
    }
    const {data,error} = await admin.rpc('grit_verify_family_pin',{
      digest:await hash(token),operation:action,proof:action === 'status' ? null : await proofFor('pin:' + token + ':' + pin),
    });
    if (error || !data) return respond({state:'unavailable'},503);
    if (data.state !== 'verified') return respond({state:data.state});
    const {data:{user:member}} = await admin.auth.admin.getUserById(data.member);
    if (!member?.email || !member.app_metadata.grit_pin_family) return respond({state:'invalid'});
    const verifier = createClient(url,publicKey,clientOptions);
    const {data:{session},error:loginError} = await verifier.auth.signInWithPassword({
      email:member.email,password:await proofFor('auth:' + member.email),
    });
    if (loginError || !session) return respond({state:'unavailable'},503);
    return respond({state:'verified',access_token:session.access_token,refresh_token:session.refresh_token});
  } catch { return respond({state:'unavailable'},503); }
});
