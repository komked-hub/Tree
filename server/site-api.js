import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { RequestError } from './request-error.js';
import { createDirectory, donorRequest, rosterBaselineKey } from './supporter-directory.js';

const deriveKey = promisify(scrypt);
const passwordOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const sessionSeconds = 8 * 60 * 60;
const administrator = 'komked';
const rosterKey = 'donations.json';
const signupPasswordLength = 12;
const rateWindow = 10 * 60 * 1000;
const usernamePattern = /^[a-z0-9가-힣][a-z0-9가-힣_-]{2,29}$/u;
const dummyPassword = { salt: '00000000000000000000000000000000', hash: '00'.repeat(64) };

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function handle(handler) {
  return async request => {
    try {
      return await handler(request);
    } catch (error) {
      if (error instanceof RequestError) return json({ error: error.message }, error.status);
      console.error('Tree of Hope API request failed:', error.name);
      return json({ error: '잠시 연결할 수 없습니다. 다시 시도해 주세요.' }, 503);
    }
  };
}

async function readPost(request, maxBytes = 4096) {
  if (request.method !== 'POST') throw new RequestError(405, '지원하지 않는 요청입니다.');
  if (request.headers.get('Origin') !== new URL(request.url).origin ||
    request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
    throw new RequestError(403, '이 사이트에서 다시 시도해 주세요.');
  }
  if (Number(request.headers.get('Content-Length')) > maxBytes) {
    throw new RequestError(413, '한 번에 저장할 내용이 너무 많습니다.');
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > maxBytes) throw new RequestError(413, '한 번에 저장할 내용이 너무 많습니다.');
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new RequestError(400, '입력 내용을 확인해 주세요.');
  }
}

function normalizeUsername(value) {
  const username = typeof value === 'string' ? value.trim().normalize('NFC').toLowerCase() : '';
  if (!usernamePattern.test(username)) {
    throw new RequestError(400, '아이디는 한글, 영문 또는 숫자 등 3~30자로 입력해 주세요.');
  }
  return username;
}

function validPassword(value) {
  return typeof value === 'string' && value.length > 0 && Buffer.byteLength(value) <= 512;
}

async function savePassword(value) {
  if (!validPassword(value) || [...value].length < signupPasswordLength) {
    throw new RequestError(400, '새 비밀번호를 12자 이상으로 입력해 주세요.');
  }
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveKey(value, salt, 64, passwordOptions);
  return { salt, hash: hash.toString('hex') };
}

async function passwordMatches(value, { salt, hash }) {
  const check = await deriveKey(value, salt, 64, passwordOptions);
  return timingSafeEqual(check, Buffer.from(hash, 'hex'));
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function sameText(first, second) {
  return first.length === second.length && timingSafeEqual(Buffer.from(first), Buffer.from(second));
}

export function createSiteApi({
  store, base, seed, campAmounts, secret, setupHash, secure = true, useStoredBaseline = false, realtime = null,
}) {
  let directory = useStoredBaseline ? null : createDirectory({ base, seed, campAmounts });
  const cookieName = secure ? '__Host-tree-session' : 'tree-session';
  const signature = value => createHmac('sha256', secret).update(value).digest('base64url');
  const cookie = (value, maxAge) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;

  async function supporterDirectory() {
    if (!directory) {
      const stored = await store.read(rosterBaselineKey);
      if (!stored?.value?.base || !stored.value.seed) throw new Error('The supporter roster has not been migrated.');
      directory = createDirectory(stored.value);
    }
    return directory;
  }

  function currentUser(request) {
    const prefix = `${cookieName}=`;
    const token = request.headers.get('Cookie')?.split(';').map(value => value.trim())
      .find(value => value.startsWith(prefix))?.slice(prefix.length) ?? '';
    const parts = token.split('.');
    if (parts.length !== 2 || !parts.every(part => /^[\w-]{1,250}$/u.test(part)) ||
      !sameText(signature(parts[0]), parts[1])) return null;
    try {
      const { username, until } = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
      if (typeof username !== 'string' || !usernamePattern.test(username) ||
        !Number.isSafeInteger(until) || until <= Date.now()) return null;
      return { username, isAdmin: username === administrator };
    } catch {
      return null;
    }
  }

  function signIn(username, status = 200) {
    const data = Buffer.from(JSON.stringify({ username, until: Date.now() + sessionSeconds * 1000 })).toString('base64url');
    return json({ user: { username, isAdmin: username === administrator } }, status, {
      'Set-Cookie': cookie(`${data}.${signature(data)}`, sessionSeconds),
    });
  }

  async function rateLimit(request) {
    const ip = secure
      ? request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for') ?? 'unknown'
      : 'localhost';
    const key = `limits/${signature(ip)}-${Math.floor(Date.now() / rateWindow)}.json`;
    for (let attempt = 0; attempt < 6; attempt++) {
      const stored = await store.read(key);
      const count = stored?.value.count ?? 0;
      if (count >= 12) throw new RequestError(429, '시도가 많습니다. 잠시 뒤 다시 시도해 주세요.');
      if (await store.write(key, { count: count + 1 }, stored?.version ?? null, 1)) return;
    }
    throw new RequestError(429, '잠시 뒤 다시 시도해 주세요.');
  }

  async function account(request) {
    if (!secret || secret.length < 32) throw new RequestError(503, '로그인 서비스에 연결할 수 없습니다.');
    if (request.method === 'GET') return json({ user: currentUser(request) });
    const body = await readPost(request);
    if (body.action === 'logout') return json({ user: null }, 200, { 'Set-Cookie': cookie('', 0) });
    if (!['login', 'signup', 'setup'].includes(body.action)) {
      throw new RequestError(400, '로그인 요청을 확인해 주세요.');
    }
    const username = normalizeUsername(body.username);
    if (!validPassword(body.password)) throw new RequestError(400, '비밀번호를 확인해 주세요.');
    await rateLimit(request);
    const key = `accounts/${digest(username)}.json`;
    const existing = await store.read(key);

    if (body.action === 'signup') {
      if (username === administrator || existing) throw new RequestError(409, '이미 사용 중인 아이디입니다.');
      const value = await savePassword(body.password);
      if (!await store.write(key, value, null)) throw new RequestError(409, '이미 사용 중인 아이디입니다.');
      return signIn(username, 201);
    }

    if (body.action === 'setup') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      if (username !== administrator || existing || !setupHash ||
        !sameText(digest(`${body.password}\0${code}`), setupHash)) {
        throw new RequestError(403, '초기 비밀번호와 관리자 설정 코드를 확인해 주세요.');
      }
      const value = await savePassword(body.newPassword);
      if (!await store.write(key, value, null)) throw new RequestError(409, '이미 설정되었습니다. 다시 로그인해 주세요.');
      return signIn(username, 201);
    }

    if (username === administrator && !existing && setupHash) return json({ setupRequired: true });
    const valid = await passwordMatches(body.password, existing?.value ?? dummyPassword);
    if (!existing || !valid) throw new RequestError(401, '아이디 또는 비밀번호가 맞지 않습니다.');
    return signIn(username);
  }

  function requireAdmin(request) {
    if (!secret || secret.length < 32 || !currentUser(request)?.isAdmin) {
      throw new RequestError(403, '관리자 계정으로 로그인해 주세요.');
    }
  }

  async function manageSupporters(request) {
    if (request.method !== 'GET') throw new RequestError(405, '지원하지 않는 요청입니다.');
    requireAdmin(request);
    const directory = await supporterDirectory();
    const stored = await store.read(rosterKey);
    return json(directory.search(directory.readState(stored?.value), new URL(request.url).searchParams));
  }

  async function supporters(request) {
    if (request.method === 'GET') {
      const directory = await supporterDirectory();
      const stored = await store.read(rosterKey);
      const { content, updates } = directory.snapshot(directory.readState(stored?.value));
      const publicData = { ...content, updates };
      if (!realtime) return json(publicData);
      const etag = `"${digest(JSON.stringify([content.revision, stored?.version, realtime]))}"`;
      if (request.headers.get('If-None-Match') === etag) {
        return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'no-store' } });
      }
      return json({ ...publicData, rosterRealtime: realtime }, 200, { ETag: etag });
    }
    requireAdmin(request);
    const mutation = donorRequest(await readPost(request, 3_000_000));
    const directory = await supporterDirectory();
    for (let attempt = 0; attempt < 6; attempt++) {
      const stored = await store.read(rosterKey);
      const current = directory.readState(stored?.value);
      const next = directory.mutate(current, mutation);
      const response = () => ({ ...directory.snapshot(next), savedCount: mutation.operations.length });
      if (next === current) return json(response());
      if (await store.write(rosterKey, next, stored?.version ?? null)) {
        return json(response(), mutation.created ? 201 : 200);
      }
    }
    throw new RequestError(409, '다른 변경이 저장 중입니다. 다시 시도해 주세요.');
  }

  return { account: handle(account), supporters: handle(supporters), manageSupporters: handle(manageSupporters) };
}
