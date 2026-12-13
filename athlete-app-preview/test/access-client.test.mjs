import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccessClient } from '../access-client.mjs';

const id = '12345678-1234-1234-1234-123456789abc';
function setup() {
  const calls = [];
  const client = createAccessClient({ endpoint: 'https://example.test/access', fetchImpl: async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return { ok: true, json: async () => ({ ok: true }) };
  }});
  return { client, calls };
}

test('accepts valid PINs and email codes while preserving leading zeros', async () => {
  const { client, calls } = setup();
  await client.signIn(id, '0123');
  await client.verifyEmailCode(id, '012345');
  assert.equal(calls[0].body.pin, '0123');
  assert.equal(calls[1].body.code, '012345');
  assert.equal(calls[0].options.cache, 'no-store');
});

test('rejects malformed credentials and athlete ids before a request', () => {
  const { client, calls } = setup();
  assert.throws(() => client.signIn(id, 'abcd'));
  assert.throws(() => client.verifyEmailCode(id, '12345'));
  assert.throws(() => client.signIn('invalid', '1234'));
  assert.equal(calls.length, 0);
});

test('requires a secure endpoint', () => {
  assert.throws(() => createAccessClient({ endpoint: 'http://example.test/access' }));
});

test('sends a verified enrollment token and preserves a leading-zero PIN', async () => {
  const { client, calls } = setup();
  await client.setPin(id, 'verified-token', '0123');
  assert.equal(calls[0].body.action, 'set-pin');
  assert.equal(calls[0].body.enrollment_token, 'verified-token');
  assert.equal(calls[0].body.pin, '0123');
  assert.throws(() => client.setPin(id, '', '0123'));
});

test('does not mistake rejected PIN or locked accounts for successful sign-in', async () => {
  for (const state of ['wrong', 'locked', 'invalid', 'unavailable']) {
    const client = createAccessClient({ endpoint: 'https://example.test/access', fetchImpl: async () => ({ ok: true, json: async () => ({ state }) }) });
    await assert.rejects(client.signIn(id, '1234'));
  }
});

test('rejects malformed or explicitly failed server responses', async () => {
  for (const body of [null, [], {error:'rejected'}]) {
    const client = createAccessClient({ endpoint: 'https://example.test/access', fetchImpl: async () => ({ok:true, json:async()=>body}) });
    await assert.rejects(client.signIn(id, '1234'));
  }
});
