import { createHash } from 'node:crypto';
import { createHomes, findHomes, HOUSE_NUMBER_LIMIT, validateContent, VILLAGES } from '../content.js';
import { RequestError } from './request-error.js';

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

export function donorOperation(body) {
  const { action = 'add', requestId } = body;
  if (typeof requestId !== 'string' || !requestIdPattern.test(requestId)) {
    throw new RequestError(400, '입력 내용을 확인하고 다시 시도해 주세요.');
  }
  const roster = rosterName(body.roster);
  if (action === 'add') {
    if (!VILLAGES.includes(body.village)) throw new RequestError(400, '후원자 구분을 선택해 주세요.');
    return { action, roster, requestId, village: body.village, name: supporterName(body.name), amount: donationAmount(body.amount) };
  }
  const { id, version } = body;
  if (!['edit', 'delete'].includes(action) ||
    !Number.isInteger(id) || id < 1 || id > HOUSE_NUMBER_LIMIT ||
    typeof version !== 'string' || !/^[a-f0-9]{64}$/u.test(version)) {
    throw new RequestError(400, '수정하거나 삭제할 후원자를 다시 선택해 주세요.');
  }
  const target = { action, roster, requestId, id, version };
  if (action === 'delete') return target;
  return { ...target, name: supporterName(body.name), amount: body.amount == null ? null : donationAmount(body.amount) };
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
    const pages = Math.max(1, Math.ceil(results.length / pageSize));
    const page = Math.min(pages, Math.max(1, Number.parseInt(params.get('page'), 10) || 1));
    return {
      page, pages, total: results.length,
      results: results.slice((page - 1) * pageSize, page * pageSize).map(({ id }) => {
        const record = records.get(id);
        return { id, name: record.name, village: record.village, amount: record.amount, version: recordVersion(record) };
      }),
    };
  }

  function mutate(state, operation) {
    const { action, roster, requestId, version } = operation;
    const key = operationKey(operation);
    if (Object.hasOwn(state.requests, requestId)) {
      if (state.requests[requestId] !== key) throw new RequestError(409, '이전 요청이 이미 처리되었습니다. 명단을 확인해 주세요.');
      return state;
    }

    const records = activeRecords(roster, state);
    const anonymous = roster === 'camp' && [...records.values()].find(record => isCampAnonymous(roster, record));
    let record;
    let id = operation.id;
    let nextId = state.nextId;
    if (action === 'add') {
      if (isCampAnonymous(roster, operation) && anonymous) {
        if (anonymous.amount == null) throw new RequestError(409, '기존 무명 후원자의 금액부터 입력해 주세요.');
        id = anonymous.id;
        const total = anonymous.amount + operation.amount;
        if (!Number.isSafeInteger(total)) throw new RequestError(409, '합산 금액이 저장 범위를 넘었습니다.');
        record = amountFor(anonymous, total);
      } else {
        while (records.has(nextId) || Object.hasOwn(state.changes[roster], nextId)) nextId++;
        if (nextId > HOUSE_NUMBER_LIMIT) throw new RequestError(409, '명단에 더 추가할 수 없습니다.');
        id = nextId++;
        record = amountFor({ id, name: operation.name, village: operation.village, note: '' }, operation.amount);
      }
    } else {
      const previous = records.get(id);
      if (!previous || recordVersion(previous) !== version) {
        throw new RequestError(409, '명단이 변경되었습니다. 최신 항목을 다시 열어 주세요.');
      }
      record = action === 'delete' ? null : amountFor({ ...previous, name: operation.name }, operation.amount);
      if (record && isCampAnonymous(roster, record) && anonymous && anonymous.id !== id) {
        throw new RequestError(409, '캠프 명단에 있는 무명 후원자 항목에서 금액을 수정해 주세요.');
      }
    }
    return {
      schema: 2, nextId,
      changes: { ...state.changes, [roster]: { ...state.changes[roster], [id]: record } },
      requests: { ...state.requests, [requestId]: key },
    };
  }

  return { readState, snapshot, search, mutate };
}
