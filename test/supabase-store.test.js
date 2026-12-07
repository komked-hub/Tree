import assert from 'node:assert/strict';
import test from 'node:test';
import { createSupabaseStore } from '../server/supabase-store.js';

const key = 'sb_secret_test_only';
const project = 'https://ifztfkxwhfcxxttoiybi.supabase.co';

test('Supabase preserves the storage contract, including stale writes and record expiry', async () => {
  const version = '459557d3-2c78-4fe3-94ae-909eca249447';
  const calls = [];
  const replies = [[], true, [{ value: { count: 1 }, version }], false];
  const store = createSupabaseStore({ key, url: `${project}/`, request: async (url, options) => {
    assert.equal(options.method, 'POST');
    assert.deepEqual(options.headers, { apikey: key, 'Content-Type': 'application/json' });
    assert.equal(options.redirect, 'error');
    calls.push({ url, ...JSON.parse(options.body) });
    return Response.json(replies.shift());
  } });

  assert.equal(await store.read('limits/test.json'), null);
  assert.equal(await store.write('limits/test.json', { count: 1 }, null, 1), true);
  assert.deepEqual(await store.read('limits/test.json'), { value: { count: 1 }, version });
  assert.equal(await store.write('limits/test.json', { count: 2 }, version, 1), false);
  assert.deepEqual(calls[1], {
    url: `${project}/rest/v1/rpc/tree_of_hope_write`,
    record_key: 'limits/test.json', record_value: { count: 1 }, expected_version: null, ttl_days: 1,
  });
  assert.deepEqual(calls[2], {
    url: `${project}/rest/v1/rpc/tree_of_hope_read`, record_key: 'limits/test.json',
  });
  assert.equal(calls[3].expected_version, version);
});

test('Supabase refuses the wrong project or a public key and surfaces storage failures', async () => {
  assert.throws(() => createSupabaseStore({ url: 'https://example.supabase.co', key }), /SUPABASE_URL/u);
  assert.throws(() => createSupabaseStore({ key: 'sb_publishable_test' }), /SUPABASE_SECRET_KEY/u);
  const store = createSupabaseStore({ key, request: async () => new Response('private details', { status: 503 }) });
  await assert.rejects(store.read('donations.json'), { message: 'Supabase storage request failed (503).' });

  const malformed = createSupabaseStore({ key, request: async () => Response.json({ value: {} }) });
  await assert.rejects(malformed.read('donations.json'), /Unexpected Supabase storage response/u);
  await assert.rejects(malformed.write('donations.json', {}, null), /Unexpected Supabase storage response/u);
});
