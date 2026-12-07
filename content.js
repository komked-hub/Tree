export const VILLAGES = ['forest', 'prayer'];
export const HOUSE_NUMBER_LIMIT = 999999;
export const ORNAMENT_LABELS = { sprout: '새싹', sapling: '묘목', zelkova: '느티나무', woodland: '숲이 담긴 액자' };
const demoHomesPerVillage = 390;
const atlasCapacity = { forest: 845, prayer: 390 };
const draftKey = 'tree-of-hope:content-draft:v1';
const sampleNames = ['희망', '은혜', '사랑', '평화', '기쁨', '소망', '빛', '감사', '온유', '새싹', '별빛', '하늘'];

const starterContent = {
  version: 1,
  siteTitle: 'TREE of HOPE',
  villages: {
    forest: { title: '신비의 숲', description: '작은 빛들이 모여\n하나의 숲이 되는 곳.' },
    prayer: { title: '기도의 마을', description: '고요한 마음과 기도가\n따뜻한 불빛에 쉬어가는 곳.' },
  },
  sampleNames: false,
  contributors: [],
  campContributors: [],
};

// Initial and final forms of a Korean consonant match the same search letter.
const hangulLetters = new Map([
  [0x1100, 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'],
  [0x1161, 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'],
  [0x11a8, 'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'],
].flatMap(([first, letters]) => [...letters].map((letter, index) => [
  String.fromCodePoint(first + index), letter,
])));

export const numberLabel = number => String(number).padStart(3, '0');

function readText(value, maxLength, label, optional = false) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if ((!optional && !trimmed) || trimmed.length > maxLength) {
    throw new Error(`${label}은 ${optional ? '최대 ' : '1–'}${maxLength}자로 입력해 주세요.`);
  }
  return trimmed;
}

function validateContributors(entries, usesHouseSprites) {
  const entryIds = new Set();
  const villageSizes = { forest: 0, prayer: 0 };
  return entries.map(entry => {
    const id = entry?.id;
    if (!Number.isInteger(id) || id < 1 || id > HOUSE_NUMBER_LIMIT) {
      throw new Error(`집 번호는 1부터 ${HOUSE_NUMBER_LIMIT}까지 입력해 주세요.`);
    }
    const village = entry.village ?? (id <= demoHomesPerVillage ? 'forest' : 'prayer');
    if (!VILLAGES.includes(village)) throw new Error(`${numberLabel(id)}호의 마을을 확인해 주세요.`);
    if (usesHouseSprites && ++villageSizes[village] > atlasCapacity[village]) {
      throw new Error(`한 마을에 배치할 수 있는 집은 ${atlasCapacity[village]}채까지입니다.`);
    }
    if (entryIds.has(id)) throw new Error(`${numberLabel(id)}호가 두 번 들어 있습니다.`);
    entryIds.add(id);
    const ornament = entry.ornament ?? null;
    if (ornament !== null && !Object.hasOwn(ORNAMENT_LABELS, ornament)) {
      throw new Error(`${numberLabel(id)}호의 장식을 확인해 주세요.`);
    }
    return {
      id,
      village,
      name: readText(entry.name, 60, '이름'),
      note: readText(entry.note, 400, '집 소개', true),
      ornament,
    };
  }).sort((left, right) => left.id - right.id);
}

export function validateContent(candidate, { usesHouseSprites = true } = {}) {
  if (candidate?.version !== 1 || typeof candidate.sampleNames !== 'boolean'
    || !Array.isArray(candidate.contributors)) {
    throw new Error('TREE of HOPE의 설정 JSON 파일을 선택해 주세요.');
  }
  const campContributors = candidate.campContributors ?? [];
  if (!Array.isArray(campContributors)) throw new Error('캠프 후원자 명단 형식을 확인해 주세요.');

  return {
    version: 1,
    revision: readText(candidate.revision, 50, '명단 버전', true),
    siteTitle: readText(candidate.siteTitle, 42, '사이트 제목'),
    villages: Object.fromEntries(VILLAGES.map(village => {
      const entry = candidate.villages?.[village];
      return [village, {
        title: readText(entry?.title, 30, '마을 이름'),
        description: readText(entry?.description, 140, '마을 소개'),
      }];
    })),
    sampleNames: candidate.sampleNames,
    contributors: validateContributors(candidate.contributors, usesHouseSprites),
    campContributors: validateContributors(campContributors, false),
  };
}

export function isLocalPreview() {
  return ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
}

export async function readPublished(response) {
  const raw = await response.json();
  const content = validateContent(raw, { usesHouseSprites: false });
  const realtime = raw.rosterRealtime;
  if (/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/u.test(realtime?.url) &&
    /^sb_publishable_[\w-]+$/u.test(realtime.publishableKey)) {
    content.rosterRealtime = {
      url: realtime.url, publishableKey: realtime.publishableKey, etag: response.headers.get('ETag'),
    };
  }
  return content;
}

export async function loadPublished({ signal, strict = false } = {}) {
  const files = isLocalPreview()
    ? ['./site-content.local.json', './site-content.json']
    : ['./site-content.json'];
  try {
    for (const file of files) {
      const response = await fetch(file, { signal });
      if (response.ok) return await readPublished(response);
      if (!(file === './site-content.local.json' && response.status === 404)) {
        throw new Error(`Roster request failed with status ${response.status}`);
      }
    }
  } catch (error) {
    if (strict) throw error;
    console.warn('The published content could not be loaded.', error);
  }
  return validateContent(starterContent);
}

export function loadDraft(revision) {
  if (!isLocalPreview()) return null;
  try {
    const text = localStorage.getItem(draftKey);
    const draft = text ? validateContent(JSON.parse(text)) : null;
    return draft?.revision === revision ? draft : null;
  } catch {
    return null;
  }
}

export function saveDraft(content) {
  const current = validateContent(content);
  localStorage.setItem(draftKey, JSON.stringify(current));
  return current;
}

function normalize(value) {
  return value.normalize('NFKD').toLocaleLowerCase('ko').trim()
    .replace(/[\u1100-\u1112\u1161-\u1175\u11a8-\u11c2]/gu, letter => hangulLetters.get(letter));
}

const initials = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const initialsOnly = /^[ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ]+$/u;
const searchKey = value => normalize(value).replace(/[^\p{L}\p{N}]/gu, '');

function initialKey(value) {
  return searchKey(value.normalize('NFC').replace(/[가-힣]/gu, letter => initials[Math.floor((letter.charCodeAt(0) - 0xac00) / 588)]));
}

export function indexSupporterName(name) {
  return { nameKey: searchKey(name), initialKey: initialKey(name) };
}

export function createHomes(content) {
  const contributors = new Map(content.contributors.map(entry => [entry.id, entry]));
  return VILLAGES.flatMap((village, index) => {
    const entries = content.contributors.filter(entry => entry.village === village);
    if (content.sampleNames) {
      for (let seat = 0; entries.length < demoHomesPerVillage && seat < demoHomesPerVillage; seat++) {
        const id = index * demoHomesPerVillage + seat + 1;
        if (contributors.has(id)) continue;
        entries.push({ id, name: sampleNames[(id - 1) % sampleNames.length], sample: true });
      }
      entries.sort((left, right) => left.id - right.id);
    }
    return entries.map(({ id, name, sample = false, note = '', ornament = null }, position) => {
      const number = numberLabel(id);
      const title = sample ? `${name}의 집 ${number}` : name;
      return {
        id, position, village, person: name, title, sample, note, ornament,
        ...indexSupporterName(name),
        search: searchKey(`${title} ${content.villages[village].title} ${number}호`),
      };
    });
  });
}

export function findHomes(homes, query, { nameOnly = false } = {}) {
  const number = !nameOnly && query.trim().match(/^(#\s*)?(\d{1,6})\s*(호)?$/u);
  if (number) {
    const exact = homes.find(home => home.id === Number(number[2]));
    if (number[1] || number[3]) return exact ? [exact] : [];
    const names = homes.filter(home => home !== exact && home.nameKey.includes(number[2]));
    return exact ? [exact, ...names] : names;
  }
  const tokens = query.trim().split(/\s+/u).map(searchKey).filter(Boolean);
  if (!tokens.length) return query.trim() ? [] : homes;
  const field = nameOnly ? 'nameKey' : 'search';
  return homes.filter(home => tokens.every(token => home[field].includes(token)
    || (initialsOnly.test(token) && home.initialKey.includes(token))));
}

// Use native input composition without moving the caret or repainting mid-syllable.
export function onCommittedInput(input, handler, dialog = null) {
  let composing = false;
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => {
    composing = false;
    handler();
  });
  input.addEventListener('input', event => {
    if (!composing && !event.isComposing) handler();
  });
  dialog?.addEventListener('cancel', event => {
    if (composing) event.preventDefault();
  });
}
