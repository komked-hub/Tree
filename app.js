const villages = {
  forest: {
    title: '신비의 숲',
    english: 'THE ENCHANTED FOREST',
    description: ['작은 빛들이 모여', '하나의 숲이 되는 곳.'],
    sky: 'night',
  },
  prayer: {
    title: '기도의 마을',
    english: 'THE PRAYER VILLAGE',
    description: ['고요한 마음과 기도가', '따뜻한 불빛에 쉬어가는 곳.'],
    sky: 'prayer-sky',
  },
};
const names = ['희망', '은혜', '사랑', '평화', '기쁨', '소망', '빛', '감사', '온유', '새싹', '별빛', '하늘'];
const homesPerVillage = 390;
const homesPerFloor = 10;
const floorCount = homesPerVillage / homesPerFloor;
const atlasColumns = 13;
const atlasRows = 5;
const atlasSize = atlasColumns * atlasRows;
const landings = [[101, 60], [264, 52], [62, 113], [319, 105], [139, 155],
  [258, 163], [81, 213], [309, 219], [143, 269], [247, 271]];
// Map leading and trailing forms of a consonant to the same search letter.
const hangulLetters = new Map([
  [0x1100, 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'],
  [0x1161, 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'],
  [0x11a8, 'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'],
].flatMap(([first, letters]) => [...letters].map((letter, index) => [
  String.fromCodePoint(first + index), letter,
])));

const numberLabel = number => String(number).padStart(3, '0');
const asset = name => `assets/pixel/${name}.png`;
const byId = id => document.getElementById(id);

function normalizeSearch(value) {
  return value.normalize('NFKD').toLocaleLowerCase('ko').trim()
    .replace(/[\u1100-\u1112\u1161-\u1175\u11a8-\u11c2]/gu, letter => hangulLetters.get(letter));
}

const listByVillage = Object.fromEntries(Object.keys(villages).map((village, index) => [
  village,
  Array.from({ length: homesPerVillage }, (_, position) => {
    const id = index * homesPerVillage + position + 1;
    const keyword = names[(id - 1) % names.length];
    const number = numberLabel(id);
    const name = `${keyword}의 집 ${number}`;
    return {
      id,
      position,
      floor: Math.floor(position / homesPerFloor),
      village,
      name,
      searchTerms: [normalizeSearch(name).replace(/\s+/gu, ''), normalizeSearch(keyword + number)],
    };
  }),
]));
const allHomes = Object.values(listByVillage).flat();

const explorer = byId('explorer');
const scene = byId('scene');
const houses = byId('houses');
const floorSlider = byId('floor-slider');
const searchDialog = byId('search-dialog');
const searchInput = byId('search-input');
const results = byId('results');
const moreResults = byId('more-results');
const homeDialog = byId('home-dialog');
let currentVillage = 'forest';
let currentFloor = -1;
let scrollFrame = null;
let houseFocus = null;
let searchLimit = 8;
let composing = false;

const stops = document.createDocumentFragment();
for (let floor = 0; floor <= floorCount; floor++) {
  stops.append(document.createElement('div'));
}
byId('floor-stops').replaceChildren(stops);

function createHouseButton(home, position) {
  const [left, top] = landings[position];
  const frame = home.position % atlasSize;
  const atlas = Math.floor(home.position / atlasSize) + 1;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'house';
  button.dataset.home = home.id;
  button.setAttribute('aria-label', `${home.name} 방문`);
  button.title = home.name;
  button.style.setProperty('--x', `${left / 384 * 100}%`);
  button.style.setProperty('--y', `${top / 320 * 100}%`);

  const sprite = document.createElement('span');
  sprite.className = 'house-sprite';
  sprite.style.backgroundImage = `url("${asset(`${home.village}-homes-${atlas}`)}")`;
  sprite.style.backgroundPosition = `${frame % atlasColumns / (atlasColumns - 1) * 100}% ${Math.floor(frame / atlasColumns) / (atlasRows - 1) * 100}%`;
  const label = document.createElement('span');
  label.className = 'house-number';
  label.textContent = numberLabel(home.id);
  button.append(sprite, label);
  button.addEventListener('click', () => openHome(home));
  return button;
}

function renderFloor(floor) {
  if (floor === currentFloor) return;
  currentFloor = floor;
  const ground = floor === floorCount;
  const first = floor * homesPerFloor;
  const visibleHomes = listByVillage[currentVillage].slice(first, first + homesPerFloor);
  const landscape = byId('landscape');
  const elevation = ['tree', 'mid', 'low'][Math.floor(floor / (floorCount / 3))];
  const nextLandscape = asset(`${currentVillage}-${ground ? 'ground' : elevation}`);
  if (landscape.getAttribute('src') !== nextLandscape) landscape.src = nextLandscape;
  scene.classList.toggle('at-ground', ground);
  houses.replaceChildren(...visibleHomes.map(createHouseButton));
  byId('floor-name').textContent = ground ? '잔디 광장' : `${floorCount - floor}층`;
  byId('floor-range').textContent = ground
    ? '나무 아래 정원'
    : `집 ${numberLabel(visibleHomes[0].id)}–${numberLabel(visibleHomes.at(-1).id)}`;
  byId('scene-caption').textContent = ground
    ? '잔디와 꽃이 자라는 나무 아래'
    : '등불이 켜진 집을 눌러 방문하세요';
  byId('floor-up').disabled = floor === 0;
  byId('floor-down').disabled = ground;
  floorSlider.value = floorCount - floor;
  floorSlider.setAttribute('aria-valuetext', ground ? '잔디 광장' : `${floorCount - floor}층`);
  floorSlider.style.setProperty('--progress', `${(floorCount - floor) / floorCount * 100}%`);
}

function goToFloor(floor) {
  const target = Math.max(0, Math.min(floorCount, floor));
  explorer.scrollTo({ top: target * explorer.clientHeight, behavior: 'instant' });
  renderFloor(target);
}

function switchVillage(village, floor = 0) {
  const changed = currentVillage !== village;
  currentVillage = village;
  const info = villages[village];
  scene.dataset.village = village;
  byId('village-title').textContent = info.title;
  byId('village-name').textContent = info.english;
  byId('village-description').replaceChildren(info.description[0], document.createElement('br'), info.description[1]);
  byId('sky').src = asset(info.sky);
  document.querySelectorAll('.village-tab').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.village === village));
  });
  if (changed) currentFloor = -1;
  goToFloor(floor);
}

explorer.addEventListener('scroll', () => {
  if (scrollFrame !== null) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = null;
    const floor = Math.round(explorer.scrollTop / explorer.clientHeight);
    renderFloor(Math.max(0, Math.min(floorCount, floor)));
  });
}, { passive: true });

const resizeObserver = new ResizeObserver(() => {
  const height = explorer.clientHeight;
  if (!height) return;
  byId('world-track').style.setProperty('--screen', `${height}px`);
  goToFloor(Math.max(0, currentFloor));
});
resizeObserver.observe(explorer);

document.querySelectorAll('.village-tab').forEach(button => {
  button.addEventListener('click', () => switchVillage(button.dataset.village));
});
byId('floor-up').addEventListener('click', () => goToFloor(currentFloor - 1));
byId('floor-down').addEventListener('click', () => goToFloor(currentFloor + 1));
byId('jump-top').addEventListener('click', () => goToFloor(0));
byId('jump-ground').addEventListener('click', () => goToFloor(floorCount));
floorSlider.addEventListener('input', () => goToFloor(floorCount - Number(floorSlider.value)));

function renderSearch() {
  const words = normalizeSearch(searchInput.value).split(/\s+/u);
  const matchingHomes = allHomes.filter(home =>
    words.every(word => home.searchTerms.some(term => term.includes(word))));
  const shown = matchingHomes.slice(0, searchLimit);
  const buttons = shown.map(home => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'search-result';
    const name = document.createElement('span');
    name.textContent = home.name;
    const location = document.createElement('small');
    location.textContent = `${villages[home.village].title} · ${floorCount - home.floor}층 ↗`;
    button.append(name, location);
    button.addEventListener('click', () => openHome(home));
    return button;
  });
  byId('result-count').textContent = `${matchingHomes.length}개의 집`;
  results.replaceChildren(...buttons);
  moreResults.hidden = matchingHomes.length <= searchLimit;
  if (!shown.length) results.textContent = '검색 결과가 없어요. 집 이름이나 번호를 다시 확인해 주세요.';
}

function updateSearch() {
  searchLimit = 8;
  results.scrollTop = 0;
  renderSearch();
}

function openSearch() {
  composing = false;
  updateSearch();
  searchDialog.showModal();
}

function openHome(home) {
  if (searchDialog.open) searchDialog.close();
  if (currentVillage !== home.village) {
    switchVillage(home.village, home.floor);
  } else {
    goToFloor(home.floor);
  }
  houseFocus = houses.querySelector(`[data-home="${home.id}"]`);
  byId('home-village').textContent = `${villages[home.village].title} · ${floorCount - home.floor}층 · ${numberLabel(home.id)}호`;
  byId('home-title').textContent = home.name;
  byId('room-image').src = asset(`${home.village}-room`);
  homeDialog.showModal();
}

byId('search-open').addEventListener('click', openSearch);
byId('welcome-search').addEventListener('click', openSearch);

searchInput.addEventListener('compositionstart', () => { composing = true; });
searchInput.addEventListener('compositionend', () => {
  composing = false;
  updateSearch();
});
searchInput.addEventListener('input', event => {
  if (!composing && !event.isComposing) updateSearch();
});
searchDialog.addEventListener('cancel', event => {
  if (composing) event.preventDefault();
});
moreResults.addEventListener('click', () => {
  const previousLimit = searchLimit;
  searchLimit += 20;
  renderSearch();
  results.children[previousLimit]?.focus();
});

for (const dialog of [searchDialog, homeDialog]) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (outside) dialog.close();
  });
}
homeDialog.addEventListener('close', () => {
  houseFocus?.focus({ preventScroll: true });
  houseFocus = null;
});

switchVillage(currentVillage);
