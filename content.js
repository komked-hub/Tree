export const VILLAGES = ['forest', 'prayer'];
export const HOMES_PER_VILLAGE = 390;
export const HOUSE_COUNT = HOMES_PER_VILLAGE * VILLAGES.length;
const draftKey = 'tree-of-hope:content-draft:v1';
const sampleNames = ['희망', '은혜', '사랑', '평화', '기쁨', '소망', '빛', '감사', '온유', '새싹', '별빛', '하늘'];

const starterContent = {
  version: 1,
  siteTitle: 'TREE of HOPE',
  villages: {
    forest: { title: '신비의 숲', description: '작은 빛들이 모여\n하나의 숲이 되는 곳.' },
    prayer: { title: '기도의 마을', description: '고요한 마음과 기도가\n따뜻한 불빛에 쉬어가는 곳.' },
  },
  sampleNames: true,
  contributors: [],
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

export function validateContent(candidate) {
  if (candidate?.version !== 1 || typeof candidate.sampleNames !== 'boolean'
    || !Array.isArray(candidate.contributors)) {
    throw new Error('TREE of HOPE의 설정 JSON 파일을 선택해 주세요.');
  }

  const entryIds = new Set();
  const contributors = candidate.contributors.map(entry => {
    const id = entry?.id;
    if (!Number.isInteger(id) || id < 1 || id > HOUSE_COUNT) {
      throw new Error(`집 번호는 1부터 ${HOUSE_COUNT}까지 입력해 주세요.`);
    }
    if (entryIds.has(id)) throw new Error(`${numberLabel(id)}호가 두 번 들어 있습니다.`);
    entryIds.add(id);
    return {
      id,
      name: readText(entry.name, 60, '이름'),
      note: readText(entry.note, 400, '집 소개', true),
    };
  });

  return {
    version: 1,
    siteTitle: readText(candidate.siteTitle, 42, '사이트 제목'),
    villages: Object.fromEntries(VILLAGES.map(village => {
      const entry = candidate.villages?.[village];
      return [village, {
        title: readText(entry?.title, 30, '마을 이름'),
        description: readText(entry?.description, 140, '마을 소개'),
      }];
    })),
    sampleNames: candidate.sampleNames,
    contributors: contributors.sort((left, right) => left.id - right.id),
  };
}

export async function loadPublished() {
  try {
    const response = await fetch('./site-content.json');
    if (response.ok) return validateContent(await response.json());
  } catch (error) {
    console.warn('The published content could not be loaded.', error);
  }
  return validateContent(starterContent);
}

export function loadDraft() {
  try {
    const text = localStorage.getItem(draftKey);
    return text ? validateContent(JSON.parse(text)) : null;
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

export function createHomes(content) {
  const contributors = new Map(content.contributors.map(entry => [entry.id, entry]));
  return VILLAGES.flatMap((village, index) => Array.from({ length: HOMES_PER_VILLAGE }, (_, position) => {
    const id = index * HOMES_PER_VILLAGE + position + 1;
    const example = sampleNames[(id - 1) % sampleNames.length];
    const record = contributors.get(id);
    const sample = !record && content.sampleNames;
    const person = record?.name ?? (sample ? example : '');
    const number = numberLabel(id);
    const title = sample ? `${example}의 집 ${number}` : person || `${number}호`;
    return {
      id,
      position,
      village,
      person,
      title,
      sample,
      note: record?.note ?? '',
      search: normalize(`${title} ${person}${number} ${content.villages[village].title} ${number}호`).replace(/\s+/gu, ''),
    };
  }));
}

export function findHomes(homes, query) {
  const tokens = normalize(query).split(/\s+/u);
  return homes.filter(home => tokens.every(token => home.search.includes(token)));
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
