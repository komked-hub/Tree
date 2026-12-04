import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { createSiteApi } from '../server/site-api.js';

const origin = 'https://tree.example';
const expectedCode = 'owner-only-code-for-the-test';
const initialPassword = 'initial-test-password';
const setup = {
  action: 'setup', username: 'komked', password: initialPassword,
  code: expectedCode, newPassword: 'an updated admin passphrase',
};
const donation = { roster: 'camp', village: 'forest', name: '테스트 나무', amount: 500000 };

function fixture() {
  const objects = new Map();
  let version = 0;
  return createSiteApi({
    store: {
      async read(key) { return objects.get(key) ?? null; },
      async write(key, value, expected) {
        if ((objects.get(key)?.version ?? null) !== expected) return false;
        objects.set(key, { value, version: String(++version) });
        return true;
      },
    },
    seed: { anonymous: { id: 10, amount: 999900 }, entries: [] },
    secret: 'a fake session key for isolated tests',
    setupHash: createHash('sha256').update(`${initialPassword}\0${expectedCode}`).digest('hex'),
  });
}

function request(data, cookie, postOrigin = origin) {
  const headers = cookie ? { Cookie: cookie } : {};
  return new Request(`${origin}/api/test`, data ? {
    method: 'POST', headers: { ...headers, Origin: postOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  } : { headers });
}

function getCookie(result) {
  const value = result.headers.get('Set-Cookie');
  assert.match(value, /HttpOnly/);
  assert.match(value, /SameSite=Strict/);
  assert.match(value, /Secure/);
  return value.split(';')[0];
}

test('Guest and member accounts cannot add donors or claim the reserved administrator ID', async () => {
  const api = fixture();
  const payload = { ...donation, requestId: randomUUID() };
  assert.equal((await api.supporters(request(payload))).status, 403);
  assert.equal((await api.account(request({ action: 'signup', username: 'Komked', password: setup.newPassword }))).status, 409);
  const signup = await api.account(request({
    action: 'signup', username: '테스트회원', password: 'a long member passphrase', isAdmin: true,
  }));
  assert.equal(signup.status, 201);
  const cookie = getCookie(signup);
  assert.deepEqual(await signup.json(), { user: { username: '테스트회원', isAdmin: false } });
  assert.equal((await api.supporters(request(payload, cookie))).status, 403);
  const signedIn = await api.account(request({ action: 'login', username: '테스트회원', password: 'a long member passphrase' }));
  assert.equal(signedIn.status, 200);
  assert.equal((await api.account(request({ action: 'login', username: '테스트회원', password: 'different' }))).status, 401);
  const logout = await api.account(request({ action: 'logout' }, cookie));
  assert.match(logout.headers.get('Set-Cookie'), /Max-Age=0/);
  assert.deepEqual(await logout.json(), { user: null });
  assert.deepEqual(await (await api.account(request(null, cookie + 'tampered'))).json(), { user: null });
});

test('The one-time administrator setup requires its code and rotates the initial password', async () => {
  const api = fixture();
  const login = { action: 'login', username: 'komked', password: initialPassword };
  const first = await api.account(request(login));
  assert.deepEqual(await first.json(), { setupRequired: true });
  assert.equal(first.headers.has('Set-Cookie'), false);
  assert.equal((await api.account(request({ ...setup, code: 'wrong' }))).status, 403);
  const configured = await api.account(request(setup));
  assert.equal(configured.status, 201);
  assert.deepEqual(await configured.json(), { user: { username: 'komked', isAdmin: true } });
  assert.equal((await api.account(request(setup))).status, 403);
  assert.equal((await api.account(request(login))).status, 401);
  assert.equal((await api.account(request({ ...login, password: setup.newPassword }))).status, 200);
});

test('Administrator writes are concurrent-safe, retryable, and public responses contain no amounts', async () => {
  const api = fixture();
  const cookie = getCookie(await api.account(request(setup)));
  const payload = { ...donation, requestId: randomUUID() };
  assert.equal((await api.supporters(request(payload, cookie, 'https://another.example'))).status, 403);
  const other = { ...donation, name: '둘째 나무', roster: 'regular', requestId: randomUUID() };
  const results = await Promise.all([payload, other].map(row => api.supporters(request(row, cookie))));
  assert.deepEqual(results.map(response => response.status), [201, 201]);
  assert.equal((await api.supporters(request(payload, cookie))).status, 200);
  assert.equal((await api.supporters(request({ ...payload, amount: 0 }, cookie))).status, 409);
  const anonymous = { ...donation, name: '무명', amount: 100, requestId: randomUUID() };
  assert.equal((await api.supporters(request(anonymous, cookie))).status, 201);
  const { updates } = await (await api.supporters(request())).json();
  assert.equal(updates.camp.length, 2);
  assert.equal(updates.regular.length, 1);
  assert.deepEqual(updates.camp.find(row => row.name === '무명'), {
    id: 10, name: '무명', village: 'forest', ornament: 'zelkova',
  });
  assert.equal(updates.camp.find(row => row.name === donation.name).ornament, 'sapling');
  for (const row of [...updates.camp, ...updates.regular]) {
    assert.deepEqual(Object.keys(row).sort(), ['id', 'name', 'ornament', 'village']);
  }
});
