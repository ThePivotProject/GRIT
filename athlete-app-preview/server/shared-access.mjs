/* Shared enrollment HTTP coordinator. Adapters must enforce durable rate limits,
   atomic single-use grants, and verified athlete/email associations. This module
   is not a complete authentication service and must not be deployed alone. */
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pin = /^\d{4}$/;
const code = /^\d{6,8}$/;
const generic = { state: 'unavailable' };
const response = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
});
export function createSharedAccessHandler({ directory, verification, credentials, limiter }) {
  if (!directory || !verification || !credentials || !limiter) throw new Error('All access adapters are required.');
  return async function handle(request, context = {}) {
    if (request.method !== 'POST') return response({ state: 'invalid' }, 405);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 2048) return response({ state: 'invalid' }, 400);
    let input;
    try { input = JSON.parse(raw); } catch { return response({ state: 'invalid' }, 400); }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return response({ state: 'invalid' }, 400);
    const { action, athlete_id: athleteId } = input;
    if (typeof action !== 'string') return response({ state: 'invalid' }, 400);
    if (action !== 'search' && (typeof athleteId !== 'string' || !uuid.test(athleteId))) return response({ state: 'invalid' }, 400);
    try {
      // limiter must use trusted infrastructure-provided identity, not a client header.
      if (!await limiter.allow({ action, athleteId, client: context.client })) return response({ state: 'locked' }, 429);
      if (action === 'search') {
        const query = typeof input.query === 'string' ? input.query.trim() : '';
        if (query.length < 2 || query.length > 80) return response({ athletes: [] });
        const athletes = await directory.search(query);
        return response({ athletes: athletes.slice(0, 10).map(({ id, name }) => ({ id, name })) });
      }
      if (action === 'request-verification') {
        // A uniform response avoids revealing whether an athlete has a contact.
        await verification.requestForAthlete(athleteId);
        return response({ state: 'requested' });
      }
      if (action === 'verify-email-code') {
        if (typeof input.code !== 'string' || !code.test(input.code)) return response({ state: 'invalid' }, 400);
        const grant = await verification.verifyForAthlete(athleteId, input.code);
        if (!grant) return response({ state: 'wrong' });
        return response({ state: 'verified', enrollment_token: grant });
      }
      if (action === 'set-pin') {
        if (typeof input.pin !== 'string' || !pin.test(input.pin) || typeof input.enrollment_token !== 'string' || input.enrollment_token.length < 32 || input.enrollment_token.length > 512) return response({ state: 'invalid' }, 400);
        // Atomic consumption and PIN creation must occur in the same transaction.
        const result = await credentials.createWithGrant(athleteId, input.enrollment_token, input.pin);
        return response(result ? { state: 'created' } : { state: 'invalid' });
      }
      if (action === 'login') {
        if (typeof input.pin !== 'string' || !pin.test(input.pin)) return response({ state: 'invalid' }, 400);
        const session = await credentials.login(athleteId, input.pin);
        return response(session ? { state: 'verified', ...session } : { state: 'wrong' });
      }
      return response({ state: 'invalid' }, 400);
    } catch { return response(generic, 503); }
  };
}
