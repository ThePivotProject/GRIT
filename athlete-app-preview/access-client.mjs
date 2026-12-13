/* Client contract for the shared sign-in service. No credentials are stored here. */
export function createAccessClient({ endpoint, fetchImpl = fetch }) {
  const target = new URL(endpoint);
  if (target.protocol !== 'https:' && target.hostname !== 'localhost' && target.hostname !== '127.0.0.1') throw new Error('A secure sign-in service is required.');
  async function request(action, payload = {}) {
    const response = await fetchImpl(target.href, {
      method:'POST', cache:'no-store', credentials:'omit',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,...payload})
    });
    if (!response.ok) throw new Error('Sign-in is temporarily unavailable. Please try again.');
    let result;
    try { result = await response.json(); } catch { throw new Error('Sign-in is temporarily unavailable. Please try again.'); }
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error('Sign-in is temporarily unavailable. Please try again.');
    const messages = { wrong: 'That code or PIN did not match. Please try again.', locked: 'Too many attempts. Please try again later.', invalid: 'This request has expired or is invalid. Please start again.', unavailable: 'Sign-in is temporarily unavailable. Please try again.' };
    if (Object.hasOwn(messages, result.state)) throw new Error(messages[result.state]);
    if (result.error) throw new Error('Sign-in could not be completed. Please try again.');
    return result;
  }
  function athleteId(value) {
    if (typeof value !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) throw new Error('Choose an athlete.');
    return value;
  }
  return {
    async search(name) {
      const query=String(name||'').trim();
      if (query.length < 2) return [];
      const result=await request('search',{query:query.slice(0,80)});
      return Array.isArray(result.athletes) ? result.athletes.map(({id,name})=>({id:athleteId(id),name:String(name)})) : [];
    },
    requestVerification(id) { return request('request-verification',{athlete_id:athleteId(id)}); },
    verifyEmailCode(id,code) {
      if (!/^\d{6,8}$/.test(String(code))) throw new Error('Enter the code from the email.');
      return request('verify-email-code',{athlete_id:athleteId(id),code:String(code)});
    },
    setPin(id, enrollmentToken, pin) {
      if (typeof enrollmentToken !== 'string' || !enrollmentToken) throw new Error('Verify your email first.');
      if (!/^\d{4}$/.test(String(pin))) throw new Error('Enter your four-digit PIN.');
      return request('set-pin',{athlete_id:athleteId(id),enrollment_token:enrollmentToken,pin:String(pin)});
    },
    signIn(id,pin) {
      if (!/^\d{4}$/.test(String(pin))) throw new Error('Enter your four-digit PIN.');
      return request('login',{athlete_id:athleteId(id),pin:String(pin)});
    }
  };
}
