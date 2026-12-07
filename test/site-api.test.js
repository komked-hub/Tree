import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import { createSiteApi } from '../server/site-api.js';
import publishedTemplate from '../site-content.json' with { type: 'json' };

const origin = 'https://tree.example';
const site = { ...publishedTemplate, contributors: [], campContributors: [], sampleNames: false };
const expectedCode = 'owner-only-code-for-the-test';
const initialPassword = 'initial-test-password';
const setup = {
  action: 'setup', username: 'komked', password: initialPassword,
  code: expectedCode, newPassword: 'an updated admin passphrase',
};
const donation = { roster: 'camp', village: 'forest', name: '테스트 나무', amount: 500000 };

function fixture({ base = site, campAmounts, legacyState, realtime } = {}) {
  const objects = new Map();
  let version = 0;
  if (legacyState) objects.set('donations.json', { value: legacyState, version: String(++version) });
  return createSiteApi({
    store: {
      async read(key) { return objects.get(key) ?? null; },
      async write(key, value, expected) {
        if ((objects.get(key)?.version ?? null) !== expected) return false;
        objects.set(key, { value, version: String(++version) });
        return true;
      },
    },
    base, campAmounts, realtime, seed: { anonymous: { id: 10, amount: 999900 }, entries: [] },
    secret: 'a fake session key for isolated tests',
    setupHash: createHash('sha256').update(`${initialPassword}\0${expectedCode}`).digest('hex'),
  });
}

function request(data, cookie, postOrigin = origin, path = '/api/test') {
  const headers = cookie ? { Cookie: cookie } : {};
  return new Request(origin + path, data ? {
    method: 'POST', headers: { ...headers, Origin: postOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  } : { headers });
}

async function search(api, cookie, roster, q = '', all = false) {
  const response = await api.manageSupporters(request(null, cookie, origin, `/api/manage-supporters?${new URLSearchParams({ roster, q, all: all ? '1' : '0' })}`));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Cache-Control'), /no-store/);
  return (await response.json()).results;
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
  assert.equal((await api.manageSupporters(request())).status, 403);
  assert.equal((await api.account(request({ action: 'signup', username: 'Komked', password: setup.newPassword }))).status, 409);
  const signup = await api.account(request({
    action: 'signup', username: '테스트회원', password: 'a long member passphrase', isAdmin: true,
  }));
  assert.equal(signup.status, 201);
  const cookie = getCookie(signup);
  assert.deepEqual(await signup.json(), { user: { username: '테스트회원', isAdmin: false } });
  assert.equal((await api.supporters(request(payload, cookie))).status, 403);
  assert.equal((await api.manageSupporters(request(null, cookie))).status, 403);
  const signedIn = await api.account(request({ action: 'login', username: '테스트회원', password: 'a long member passphrase' }));
  assert.equal(signedIn.status, 200);
  assert.equal((await api.account(request({ action: 'login', username: '테스트회원', password: 'different' }))).status, 401);
  const logout = await api.account(request({ action: 'logout' }, cookie));
  assert.match(logout.headers.get('Set-Cookie'), /Max-Age=0/);
  assert.deepEqual(await logout.json(), { user: null });
  assert.deepEqual(await (await api.account(request(null, cookie + 'tampered'))).json(), { user: null });
});

test('A live roster version changes after a save and serves the updated public roster', async () => {
  const realtime = { url: 'https://fixture.supabase.co', publishableKey: 'sb_publishable_fixture' };
  const api = fixture({ realtime });
  const first = await api.supporters(request());
  const etag = first.headers.get('ETag');
  assert.ok(etag);
  assert.deepEqual((await first.json()).rosterRealtime, realtime);

  const checkVersion = () => api.supporters(new Request(origin+'/api/supporters', { headers: { 'If-None-Match': etag } }));
  assert.equal((await checkVersion()).status, 304);
  const cookie = getCookie(await api.account(request(setup)));
  assert.equal((await api.supporters(request({ ...donation, requestId: randomUUID() }, cookie))).status, 201);

  const changed = await checkVersion();
  assert.equal(changed.status, 200);
  assert.notEqual(changed.headers.get('ETag'), etag);
  const published = await changed.json();
  const record = published.campContributors.find(row => row.name === donation.name);
  assert.equal(record.ornament, 'sapling');
  assert.equal(Object.hasOwn(record, 'amount'), false);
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
    id: 10, name: '무명', village: 'forest', ornament: 'zelkova', note: '',
  });
  assert.equal(updates.camp.find(row => row.name === donation.name).ornament, 'sapling');
  for (const row of [...updates.camp, ...updates.regular]) {
    assert.deepEqual(Object.keys(row).sort(), ['id', 'name', 'note', 'ornament', 'village']);
  }
});

test('Administrators can edit published campaign and regular records, and deletions persist in the published response', async () => {
  const base = {
    ...site,
    contributors: [{ id: 1, village: 'forest', name: '기존 정기후원자', ornament: 'sapling', note: '보존할 소개' }],
    campContributors: [{ id: 1, village: 'prayer', name: '기존 캠프후원자', ornament: 'sprout' }],
  };
  const api = fixture({ base, campAmounts: { 1: 60000 } });
  const cookie = getCookie(await api.account(request(setup)));
  const [regular] = await search(api, cookie, 'regular', 'ㄱㅈ');
  assert.equal(regular.amount, null);
  const [camp] = await search(api, cookie, 'camp', '기존 캠프');
  assert.equal(camp.amount, 60000);

  const regularEdit = { action: 'edit', roster: 'regular', id: regular.id, version: regular.version,
    requestId: randomUUID(), name: '수정된 정기후원자' };
  assert.equal((await api.supporters(request(regularEdit, cookie))).status, 200);
  const [renamed] = await search(api, cookie, 'regular', regularEdit.name);
  assert.equal(renamed.amount, null);
  const amountEdit = { ...regularEdit, version: renamed.version, requestId: randomUUID(), amount: 1000000 };
  const changed = await api.supporters(request(amountEdit, cookie));
  assert.equal(changed.status, 200);
  const { content } = await changed.json();
  assert.deepEqual(content.contributors[0], {
    id: 1, village: 'forest', name: regularEdit.name, note: '보존할 소개', ornament: 'zelkova',
  });
  assert.equal((await api.supporters(request({ ...regularEdit, requestId: randomUUID() }, cookie))).status, 409);

  const deletion = { action: 'delete', roster: 'camp', id: camp.id, version: camp.version, requestId: randomUUID() };
  assert.equal((await api.supporters(request(deletion, cookie))).status, 200);
  assert.equal((await api.supporters(request(deletion, cookie))).status, 200);
  assert.deepEqual(await search(api, cookie, 'camp', '기존 캠프'), []);
  const visible = await (await api.supporters(request())).json();
  assert.equal(visible.campContributors.some(row => row.id === camp.id), false);
  assert.equal(visible.contributors[0].name, regularEdit.name);
  assert.equal(JSON.stringify(visible).includes('"amount"'), false);
});

test('Existing private ledger entries migrate without duplicates, and new anonymous records do not revive a deleted total', async () => {
  const oldAddition = { ...donation, id: 900001, requestId: randomUUID() };
  const api = fixture({
    legacyState: { anonymous: { id: 10, amount: 999900 }, entries: [
      oldAddition, { ...donation, name: '무명', amount: 100, id: 900002, requestId: randomUUID() },
    ] },
  });
  const cookie = getCookie(await api.account(request(setup)));
  const [before] = await search(api, cookie, 'camp', '무명');
  assert.equal(before.amount, 1000000);
  const { id, ...retry } = oldAddition;
  assert.equal((await api.supporters(request(retry, cookie))).status, 200);
  const edit = { action: 'edit', roster: 'camp', id: before.id, version: before.version,
    requestId: randomUUID(), name: '무명', amount: 300000 };
  assert.equal((await api.supporters(request(edit, cookie))).status, 200);
  const [changed] = await search(api, cookie, 'camp', '무명');
  assert.equal(changed.amount, 300000);
  const deletion = { action: 'delete', roster: 'camp', id: changed.id, version: changed.version, requestId: randomUUID() };
  assert.equal((await api.supporters(request(deletion, cookie))).status, 200);
  assert.equal((await api.supporters(request({ ...donation, name: '무명', amount: 50000, requestId: randomUUID() }, cookie))).status, 201);
  const [replacement] = await search(api, cookie, 'camp', '무명');
  assert.notEqual(replacement.id, changed.id);
  assert.equal(replacement.amount, 50000);
  assert.equal((await search(api, cookie, 'camp', oldAddition.name)).length, 1);
});

test('A batch is atomic across rosters and retries cannot duplicate additions', async () => {
  const base = {
    ...site,
    contributors: [{ id: 1, village: 'forest', name: '정기 원본' }],
    campContributors: [{ id: 2, village: 'prayer', name: '캠프 원본' }],
  };
  const api = fixture({ base, campAmounts: { 2: 60000 } });
  const cookie = getCookie(await api.account(request(setup)));
  const [regular] = await search(api, cookie, 'regular', '정기');
  const [camp] = await search(api, cookie, 'camp', '캠프');
  const editRegular = { action: 'edit', roster: 'regular', id: 1, version: regular.version, name: '정기 변경' };
  const editCamp = { action: 'edit', roster: 'camp', id: 2, version: camp.version, name: '캠프 변경', amount: 500000 };
  const add = { ...donation, action: 'add' };
  const failing = { action: 'batch', requestId: randomUUID(), changes: [
    editRegular, { ...editCamp, version: '0'.repeat(64) }, add,
  ] };
  assert.equal((await api.supporters(request(failing, cookie))).status, 409);
  assert.equal((await search(api, cookie, 'regular', '정기 원본')).length, 1);
  assert.equal((await search(api, cookie, 'camp', donation.name)).length, 0);
  const batch = { action: 'batch', requestId: randomUUID(), changes: [editRegular, editCamp, add] };
  assert.equal((await api.supporters(request(batch))).status, 403);
  const saved = await api.supporters(request(batch, cookie));
  assert.equal(saved.status, 200);
  const { content, savedCount } = await saved.json();
  assert.equal(savedCount, 3);
  assert.equal(content.contributors[0].name, '정기 변경');
  assert.deepEqual(content.campContributors.find(row => row.id === 2), {
    id: 2, village: 'prayer', name: '캠프 변경', note: '', ornament: 'sapling',
  });
  assert.equal((await api.supporters(request(batch, cookie))).status, 200);
  assert.equal((await search(api, cookie, 'camp', donation.name)).length, 1);
  assert.equal((await api.supporters(request({ ...batch, changes: [editRegular] }, cookie))).status, 409);
  assert.equal((await api.supporters(request({
    ...batch, requestId: randomUUID(), changes: [editRegular, editRegular],
  }, cookie))).status, 400);
});

test('The scrollable administrator list and a batch can cover both complete rosters', async () => {
  const createRows = (label, count) => Array.from({ length: count }, (_, index) => ({
    id: index + 1, village: 'forest', name: `${label} ${index + 1}`,
  }));
  const api = fixture({ base: {
    ...site, contributors: createRows('정기', 856), campContributors: createRows('캠프', 215),
  } });
  const cookie = getCookie(await api.account(request(setup)));
  const regular = await search(api, cookie, 'regular', '', true);
  const camp = await search(api, cookie, 'camp', '', true);
  assert.equal(regular.length, 856);
  assert.equal(camp.length, 215);
  assert.equal((await search(api, cookie, 'regular')).length, 10);
  const changes = [['regular', regular], ['camp', camp]].flatMap(([roster, rows]) =>
    rows.map(({ id, version, name }) => ({ action: 'edit', roster, id, version, name: name + ' 수정', amount: 100000 })));
  const saved = await api.supporters(request({ action: 'batch', requestId: randomUUID(), changes }, cookie));
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).savedCount, 1071);
});
