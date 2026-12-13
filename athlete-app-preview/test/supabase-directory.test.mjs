import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseDirectory } from '../server/supabase-directory.mjs';
function mock(error = null) {
  const calls=[]; const query={select(x){calls.push(['select',x]);return query},ilike(k,v){calls.push(['ilike',k,v]);return query},order(k,v){calls.push(['order',k,v]);return query},limit(n){calls.push(['limit',n]);return Promise.resolve({data:[{id:'id',display_name:'Sample',email:'secret'}],error})}};
  return {calls,from(table){calls.push(['from',table]);return query}};
}
test('search limits output to id and name and escapes wildcards',async()=>{const db=mock();const out=await createSupabaseDirectory(db).search('  Sam_%  ');assert.deepEqual(out,[{id:'id',name:'Sample'}]);assert.deepEqual(db.calls[1],['select','id,display_name']);assert.deepEqual(db.calls[2],['ilike','display_name','%Sam\\_\\%%']);assert.deepEqual(db.calls.at(-1),['limit',10]);});
test('ignores too-short searches and reports database errors',async()=>{const db=mock();assert.deepEqual(await createSupabaseDirectory(db).search('A'),[]);assert.equal(db.calls.length,0);await assert.rejects(createSupabaseDirectory(mock({message:'failed'})).search('Sample'),/unavailable/);});
