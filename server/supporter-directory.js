import { createHash } from 'node:crypto';
import { createHomes, findHomes, HOUSE_NUMBER_LIMIT, validateContent, VILLAGES } from '../content.js';
import { RequestError } from './request-error.js';

export const rosterBaselineKey = 'roster-base.json';

const maxAmount = 1000000000000;
const rosterKeys = { camp: 'campContributors', regular: 'contributors' };
const usernameOrder = new Intl.Collator('ko', { numeric: true });
const requestIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const pageSize = 10;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const firstNewId = 900001;

function rosterName(roster) {
  if (typeof roster !== 'string' || !Object.hasOwn(rosterKeys, roster)) {
    throw new RequestError(400, '후원자 명단을 선택해 주세요.');
  }
  return roster;
}

function supporterName(value) {
  const name = typeof value === 'string' ? value.trim().normalize('NFC') : '';
  if (!name || name.length > 60 || /[\x00-\x1f\x7f]/u.test(name)) {
    throw new RequestError(400, '후원자 이름을 1~60자로 입력해 주세요.');
  }
  return name;
}

function donationAmount(amount) {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > maxAmount) {
    throw new RequestError(400, '후원 금액을 0원 이상 정수로 입력해 주세요.');
  }
  return amount;
}

function ornamentFor(amount) {
  if (amount < 100000) return 'sprout';
  if (amount < 1000000) return 'sapling';
  if (amount < 10000000) return 'zelkova';
  return 'woodland';
}

function amountFor(record, input) {
  if (input == null) return record;
  return { ...record, amount: input, ornament: ornamentFor(input) };
}

const isCampAnonymous = (roster, record) => roster === 'camp' && record.village === 'forest' && record.name === '무명';
const publicRecord = ({ id, village, name, note, ornament }) => ({ id, village, name, note, ornament });
const recordVersion = record => digest([record.id, record.village, record.name, record.note, record.ornament, record.amount]);

function operationKey({ action, roster, id, version, village, name, amount }) {
  return digest([action, roster, id, version, village, name, amount]);
}

function donorOperation(body) {
  const { action = 'add' } = body;
  const roster = rosterName(body.roster);
  if (action === 'add') {
    if (!VILLAGES.includes(body.village)) throw new RequestError(400, '후원자 구분을 선택해 주세요.');
    return { action, roster, village: body.village, name: supporterName(body.name), amount: donationAmount(body.amount) };
  }
  const { id, version } = body;
  if (!['edit', 'delete'].includes(action) ||
    !Number.isInteger(id) || id < 1 || id > HOUSE_NUMBER_LIMIT ||
    typeof version !== 'string' || !/^[a-f0-9]{64}$/u.test(version)) {
    throw new RequestError(400, '수정하거나 삭제할 후원자를 다시 선택해 주세요.');
  }
  const target = { action, roster, id, version };
  if (action === 'delete') return target;
  return { ...target, name: supporterName(body.name), amount: body.amount == null ? null : donationAmount(body.amount) };
}

export function donorRequest(body) {
  const { requestId } = body;
  if (typeof requestId !== 'string' || !requestIdPattern.test(requestId)) {
    throw new RequestError(400, '입력 내용을 확인하고 다시 시도해 주세요.');
  }
  if (body.action !== 'batch') {
    const operation = donorOperation(body);
    return { requestId, operations: [operation], key: operationKey(operation), created: operation.action === 'add' };
  }
  if (!Array.isArray(body.changes) || !body.changes.length ||
    body.changes.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw new RequestError(400, '저장할 변경 사항을 확인해 주세요.');
  }
  const operations = body.changes.map(donorOperation);
  const records = operations.filter(row => row.action !== 'add').map(row => `${row.roster}:${row.id}`);
  if (new Set(records).size !== records.length) throw new RequestError(400, '같은 후원자의 변경 사항이 두 번 들어 있습니다.');
  return { requestId, operations, key: digest(['batch', operations.map(operationKey)]), created: false };
}

export function createDirectory({ base, seed, campAmounts = {} }) {
  const published = validateContent(base, { usesHouseSprites: false });
  const original = Object.fromEntries(Object.entries(rosterKeys).map(([roster, key]) => [
    roster, new Map(published[key].map(row => [
      row.id, { ...row, amount: roster === 'camp' ? campAmounts[row.id] ?? null : null },
    ])),
  ]));

  // Deployed stores used an additions ledger. Read it without writing until the next administrator action.
  function readState(stored) {
    const data = stored ?? seed;
    if (data.schema === 2) return data;
    const changes = { camp: {}, regular: {} };
    const requests = {};
    let anonymousAmount = data.anonymous.amount;
    let nextId = firstNewId + data.entries.length;
    for (const entry of data.entries) {
      if (entry.requestId) requests[entry.requestId] = operationKey({ ...entry, id: undefined, action: 'add' });
      nextId = Math.max(nextId, entry.id + 1);
      if (isCampAnonymous(entry.roster, entry)) {
        anonymousAmount += entry.amount;
      } else {
        const { id, name, village, amount } = entry;
        changes[entry.roster][id] = amountFor({
          id, name, village, note: original[entry.roster].get(id)?.note ?? '',
        }, amount);
      }
    }
    const { id } = data.anonymous;
    changes.camp[id] = amountFor({
      id, name: '무명', village: 'forest', note: original.camp.get(id)?.note ?? '',
    }, anonymousAmount);
    return { schema: 2, changes, requests, nextId };
  }

  function activeRecords(roster, state) {
    const records = new Map(original[roster]);
    for (const [id, record] of Object.entries(state.changes[roster])) {
      if (record) records.set(Number(id), record);
      else records.delete(Number(id));
    }
    return records;
  }

  function snapshot(state) {
    const content = { ...published };
    const updates = {};
    for (const [roster, key] of Object.entries(rosterKeys)) {
      content[key] = [...activeRecords(roster, state).values()].sort((a, b) => a.id - b.id).map(publicRecord);
      updates[roster] = Object.values(state.changes[roster]).filter(Boolean).map(publicRecord);
    }
    return { content, updates };
  }

  function search(state, params) {
    const roster = rosterName(params.get('roster') ?? 'regular');
    const query = (params.get('q') ?? '').slice(0, 60);
    const records = activeRecords(roster, state);
    const homes = createHomes({ ...published, contributors: [...records.values()], sampleNames: false });
    const results = findHomes(homes, query, { nameOnly: true }).sort((a, b) =>
      VILLAGES.indexOf(a.village) - VILLAGES.indexOf(b.village) || usernameOrder.compare(a.person, b.person) || a.id - b.id);
    const all = params.get('all') === '1';
    const pages = all ? 1 : Math.max(1, Math.ceil(results.length / pageSize));
    const page = Math.min(pages, Math.max(1, Number.parseInt(params.get('page'), 10) || 1));
    return {
      page, pages, total: results.length,
      results: (all ? results : results.slice((page - 1) * pageSize, page * pageSize)).map(({ id }) => {
        const record = records.get(id);
        return { id, name: record.name, village: record.village, amount: record.amount, version: recordVersion(record) };
      }),
    };
  }

  function mutate(state, { requestId, operations, key }) {
    if (Object.hasOwn(state.requests, requestId)) {
      if (state.requests[requestId] !== key) throw new RequestError(409, '이전 요청이 이미 처리되었습니다. 명단을 확인해 주세요.');
      return state;
    }

    const records = { camp: activeRecords('camp', state), regular: activeRecords('regular', state) };
    const changes = { camp: { ...state.changes.camp }, regular: { ...state.changes.regular } };
    let nextId = state.nextId;

    function setRecord(roster, id, record) {
      changes[roster][id] = record;
      if (record) records[roster].set(id, record);
      else records[roster].delete(id);
    }

    for (const { action, roster, id, version, name, amount } of operations) {
      if (action === 'add') continue;
      const previous = records[roster].get(id);
      if (!previous || recordVersion(previous) !== version) {
        throw new RequestError(409, `${roster === 'camp' ? '캠프' : '정기'} 명단의 ${id}번 기록이 변경되었습니다. 최신 항목을 다시 열어 주세요.`);
      }
      setRecord(roster, id, action === 'delete' ? null : amountFor({ ...previous, name }, amount));
    }

    const anonymousRecords = [...records.camp.values()].filter(record => isCampAnonymous('camp', record));
    if (anonymousRecords.length > 1) throw new RequestError(409, '캠프 명단에 있는 무명 후원자 항목에서 금액을 수정해 주세요.');
    let anonymous = anonymousRecords[0];
    for (const operation of operations) {
      const { action, roster, name, village, amount } = operation;
      if (action !== 'add') continue;
      if (isCampAnonymous(roster, operation) && anonymous) {
        if (anonymous.amount == null) throw new RequestError(409, '기존 무명 후원자의 금액부터 입력해 주세요.');
        const total = anonymous.amount + amount;
        if (!Number.isSafeInteger(total)) throw new RequestError(409, '합산 금액이 저장 범위를 넘었습니다.');
        anonymous = amountFor(anonymous, total);
        setRecord(roster, anonymous.id, anonymous);
      } else {
        while (records[roster].has(nextId) || Object.hasOwn(changes[roster], nextId)) nextId++;
        if (nextId > HOUSE_NUMBER_LIMIT) throw new RequestError(409, '명단에 더 추가할 수 없습니다.');
        const id = nextId++;
        const record = amountFor({ id, name, village, note: '' }, amount);
        setRecord(roster, id, record);
        if (isCampAnonymous(roster, record)) anonymous = record;
      }
    }
    return {
      schema: 2, nextId, changes,
      requests: { ...state.requests, [requestId]: key },
    };
  }

  return { readState, snapshot, search, mutate };
}
