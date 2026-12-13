import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAthleteDataClient } from '../athlete-data.mjs';
const id = '12345678-1234-1234-1234-123456789abc';
function mock({ user = { id: 'user' }, fail = false } = {}) {
  const queries = [];
  return { queries, auth: { getUser: async () => ({ data: { user }, error: null }) }, from(table) {
    const q = { table }; queries.push(q);
    const b = { select(v) { q.columns = v; return b; }, eq(k,v) { q[k] = v; return b; }, gte(k,v) { q.after = v; return b; }, order(k,v) { q.order = [k,v]; return b; }, limit() { return Promise.resolve({ data: fail ? null : table === 'grit_appointments' ? [{ starts_at: '2026-12-14T12:00:00Z' }] : [{ id: 'homework' }], error: fail ? {} : null }); } };
    return b;
  }};
}
test('reads the latest homework and next session for the selected athlete', async () => {
  const db = mock(); const result = await createAthleteDataClient(db).loadTraining(id, new Date('2026-12-13T00:00:00Z'));
  assert.equal(result.homework.id, 'homework'); assert.equal(result.nextSession.starts_at, '2026-12-14T12:00:00Z');
  assert.ok(db.queries.every(q => q.athlete_id === id)); assert.equal(db.queries[1].after, '2026-12-13T00:00:00.000Z');
});
test('does not query athlete information without a signed-in user', async () => {
  const db = mock({ user: null }); await assert.rejects(createAthleteDataClient(db).loadTraining(id), /sign in/); assert.equal(db.queries.length, 0);
});
test('does not treat database errors as empty training', async () => {
  const db = mock({ fail: true }); await assert.rejects(createAthleteDataClient(db).loadTraining(id), /could not be loaded/);
});

test('saves only supplied profile details with the signed-in user', async () => {
  let saved;
  const db = { auth: { getUser: async () => ({ data: { user: { id: 'signed-in' } } }) }, from(table) {
    assert.equal(table, 'grit_athlete_profile_details');
    return { upsert(row, opts) { saved = row; assert.equal(opts.onConflict, 'athlete_id'); return { select() { return { single: async () => ({ data: row, error: null }) }; } }; } };
  }};
  const result = await createAthleteDataClient(db).saveProfile(id, { grit_motto: 'Keep going' });
  assert.equal(result.grit_motto, 'Keep going'); assert.equal(saved.updated_by, 'signed-in'); assert.equal(saved.athlete_id, id); assert.equal('favorite_movie' in saved, false);
});
test('rejects unapproved fields and unauthenticated profile saves', async () => {
  const db = mock({ user: null });
  await assert.rejects(createAthleteDataClient(db).saveProfile(id, { updated_by: 'other' }), /Check/);
  await assert.rejects(createAthleteDataClient(db).saveProfile(id, { grit_motto: 'Hi' }), /sign in/);
  assert.equal(db.queries.length, 0);
});
test('reports profile save failures', async () => {
  const db = { auth: { getUser: async () => ({ data: { user: { id: 'user' } } }) }, from() { return { upsert() { return { select() { return { single: async () => ({ data: null, error: {} }) }; } }; } }; } };
  await assert.rejects(createAthleteDataClient(db).saveProfile(id, { grit_motto: 'Hi' }), /could not be saved/);
});
