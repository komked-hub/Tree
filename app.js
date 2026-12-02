import {
  ORNAMENT_LABELS, VILLAGES, createHomes, findHomes, loadDraft, loadPublished,
  numberLabel, onCommittedInput,
} from './content.js';
import { createOrnament } from './ornaments.js';
import {
  WORLD_WIDTH, CAMERA_HEIGHT, cameraForFloor, cameraForHome,
  createLayout, createWorld, floorAt, floorForHome, visiblePlaces,
} from './world.js';

const byId = id => document.getElementById(id);
const routes = {
  world: { element: byId('explorer'), url: './' },
  directory: { element: byId('directory-view'), url: '?view=directory' },
};
const villageEnglish = { forest: 'THE ENCHANTED FOREST', prayer: 'THE PRAYER VILLAGE' };
const villageAudience = {
  forest: '개인 후원자의 이름을 담는 숲입니다.',
  prayer: '기관 후원자의 이름을 담는 마을입니다.',
};
const atlasColumns = 13;
const atlasRows = 5;
const atlasSize = atlasColumns * atlasRows;
const languageOrder = new Intl.Collator('ko', { numeric: true });

const explorer = routes.world.element;
const frame = byId('scene-frame');
const scene = byId('scene');
const houses = byId('houses');
const floorSlider = byId('floor-slider');
const searchDialog = byId('search-dialog');
const searchInput = byId('search-input');
const results = byId('results');
const moreResults = byId('more-results');
const homeDialog = byId('home-dialog');
const roomOrnament = byId('room-ornament');
const ornamentDialog = byId('ornament-dialog');
const menuButton = byId('menu-button');
const menu = byId('main-menu');
const signArea = byId('sign-area');
const signGrid = byId('sign-grid');
const directoryInput = byId('directory-search');
const directoryPageSelect = byId('directory-page');

const cameraByVillage = { forest: 0, prayer: 0 };
const onScreenHomes = new Map();
let currentVillage = 'forest';
let cameraY = 0;
let scrollScale = 1;
let scrollFrame = null;
let currentRoute = null;
let activeHouse = null;
let lastFocus = null;
let searchLimit = 8;
let directoryPage = 0;
let directoryPageSize = 24;

const published = await loadPublished();
const content = loadDraft(published.revision) ?? published;
const homes = createHomes(content);
const villages = Object.fromEntries(VILLAGES.map(village => {
  const villageHomes = homes.filter(home => home.village === village);
  return [village, { houses: villageHomes, layout: createLayout(villageHomes.length) }];
}));
const world = createWorld(byId('world-canvas'), () => {
  if (currentRoute === 'world') world.draw(currentVillage, villages[currentVillage].layout, cameraY);
});

function makeHomeButton(home) {
  const index = home.position % atlasSize;
  const atlas = Math.floor(home.position / atlasSize) + 1;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'house';
  button.dataset.home = home.id;
  button.setAttribute('aria-label', `${home.title} ${numberLabel(home.id)}호 방문`);
  button.title = home.title;

  const sprite = document.createElement('span');
  sprite.className = 'house-sprite';
  sprite.style.backgroundImage = `url("assets/pixel/${home.village}-homes-${atlas}.png")`;
  const column = index % atlasColumns;
  const row = Math.floor(index / atlasColumns);
  sprite.style.backgroundPosition = `${column / (atlasColumns - 1) * 100}% ${row / (atlasRows - 1) * 100}%`;
  const name = document.createElement('span');
  name.className = 'house-name';
  name.textContent = home.sample ? numberLabel(home.id) : home.person;
  button.append(sprite, name);
  button.addEventListener('click', () => openHome(home, button));
  return button;
}

function updateHouses(places) {
  const seats = villages[currentVillage].houses;
  const visible = new Set(places.map(place => seats[place.position].id));
  for (const [id, button] of onScreenHomes) {
    if (visible.has(id)) continue;
    if (document.activeElement === button) explorer.focus({ preventScroll: true });
    button.remove();
    onScreenHomes.delete(id);
  }
  for (const { position, x, y } of places) {
    const home = seats[position];
    let button = onScreenHomes.get(home.id);
    if (!button) {
      button = makeHomeButton(home);
      onScreenHomes.set(home.id, button);
      const later = [...houses.children].find(child => Number(child.dataset.home) > home.id);
      houses.insertBefore(button, later ?? null);
      button.style.setProperty('--x', `${x / WORLD_WIDTH * 100}%`);
    }
    button.style.setProperty('--y', `${(y - Math.round(cameraY)) / CAMERA_HEIGHT * 100}%`);
  }
}

function showCamera(y) {
  const { houses: seats, layout } = villages[currentVillage];
  cameraY = Math.max(0, Math.min(layout.groundY, y));
  cameraByVillage[currentVillage] = cameraY;
  world.draw(currentVillage, layout, cameraY);
  const places = visiblePlaces(currentVillage, layout, cameraY);
  updateHouses(places);

  const floor = floorAt(layout, cameraY);
  const lawn = floor === layout.floors;
  const height = layout.floors - floor;
  let range = '가지와 다리로 이어진 나무';
  if (lawn) {
    range = layout.homeCount ? '나무 아래 정원' : '등록된 집이 없습니다';
  } else if (places.length) {
    range = `집 ${numberLabel(seats[places[0].position].id)}–${numberLabel(seats[places.at(-1).position].id)}`;
  }

  byId('floor-name').textContent = lawn ? '잔디 광장' : `${height}층`;
  byId('floor-range').textContent = range;
  byId('scene-caption').textContent = lawn ? '가을빛이 내려앉은 잔디 광장' : '등불이 켜진 집을 눌러 방문하세요';
  byId('floor-up').disabled = floor === 0;
  byId('floor-down').disabled = lawn;
  floorSlider.max = layout.floors;
  floorSlider.disabled = !layout.floors;
  floorSlider.value = height;
  floorSlider.setAttribute('aria-valuetext', lawn ? '잔디 광장' : `${height}층`);
  floorSlider.style.setProperty('--progress', `${layout.groundY ? (1 - cameraY / layout.groundY) * 100 : 0}%`);
}

function goToCamera(y) {
  if (currentRoute !== 'world') return;
  const limit = villages[currentVillage].layout.groundY;
  const target = Math.max(0, Math.min(limit, y));
  explorer.scrollTo({ top: target * scrollScale, behavior: 'instant' });
  showCamera(target);
}

function sizeWorld(target = cameraByVillage[currentVillage]) {
  if (currentRoute !== 'world' || !explorer.clientHeight || !frame.clientHeight) return;
  const height = explorer.clientHeight;
  byId('world-track').style.setProperty('--view-height', `${height}px`);
  scrollScale = Math.max(.8, frame.clientHeight / CAMERA_HEIGHT);
  world.resize(frame.clientWidth / frame.clientHeight);
  byId('world-track').style.setProperty('--track-height', `${height + villages[currentVillage].layout.groundY * scrollScale}px`);
  goToCamera(target);
}

explorer.addEventListener('scroll', () => {
  if (currentRoute !== 'world' || scrollFrame !== null) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = null;
    if (currentRoute !== 'world') return;
    const end = explorer.scrollHeight - explorer.clientHeight;
    showCamera(explorer.scrollTop >= end - 1 ? villages[currentVillage].layout.groundY : explorer.scrollTop / scrollScale);
  });
}, { passive: true });

const worldResize = new ResizeObserver(() => sizeWorld());
worldResize.observe(explorer);
worldResize.observe(frame);

function applyVillageLabels() {
  const village = content.villages[currentVillage];
  scene.dataset.village = currentVillage;
  byId('village-title').textContent = village.title;
  byId('village-name').textContent = villageEnglish[currentVillage];
  byId('village-description').textContent = village.description;
  byId('village-audience').textContent = villageAudience[currentVillage];
  document.querySelectorAll('.village-tab').forEach(button => {
    button.textContent = content.villages[button.dataset.village].title;
    button.setAttribute('aria-pressed', String(currentVillage === button.dataset.village && currentRoute === 'world'));
  });
  for (const id of VILLAGES) {
    byId('directory-village').querySelector(`option[value="${id}"]`).textContent = content.villages[id].title;
  }
}

function switchVillage(village, target = cameraByVillage[village]) {
  currentVillage = village;
  applyVillageLabels();
  if (currentRoute === 'world') sizeWorld(target);
}

document.querySelectorAll('.village-tab').forEach(button => {
  button.addEventListener('click', () => {
    if (currentRoute !== 'world') navigate('world');
    switchVillage(button.dataset.village);
  });
});
function stepFloor(direction) {
  const layout = villages[currentVillage].layout;
  goToCamera(cameraForFloor(layout, floorAt(layout, cameraY) + direction));
}
byId('floor-up').addEventListener('click', () => stepFloor(-1));
byId('floor-down').addEventListener('click', () => stepFloor(1));
byId('jump-top').addEventListener('click', () => goToCamera(0));
byId('jump-ground').addEventListener('click', () => goToCamera(villages[currentVillage].layout.groundY));
floorSlider.addEventListener('input', () => {
  const layout = villages[currentVillage].layout;
  goToCamera(cameraForFloor(layout, layout.floors - Number(floorSlider.value)));
});

function makeSign(home) {
  const sign = document.createElement('button');
  sign.type = 'button';
  sign.className = 'wood-sign';
  sign.dataset.signVillage = home.village;
  if (Array.from(home.person).length > 10) sign.classList.add('long-sign-name');
  sign.setAttribute('aria-label', `${home.person}, ${numberLabel(home.id)}호${home.sample ? ', 예시 이름' : ''}`);
  sign.title = `${home.person} · ${numberLabel(home.id)}호`;
  const name = document.createElement('span');
  name.className = 'sign-name';
  name.textContent = home.person;
  const number = document.createElement('span');
  number.className = 'sign-number';
  number.textContent = `${numberLabel(home.id)}호${home.sample && content.contributors.length ? ' · 예시' : ''}`;
  sign.append(name, number);
  sign.addEventListener('click', () => openHome(home, sign));
  return sign;
}

function renderDirectory() {
  const village = byId('directory-village').value;
  const roster = homes.filter(home => home.person && (village === 'all' || home.village === village));
  const matching = findHomes(roster, directoryInput.value);
  if (byId('directory-sort').value === 'name') {
    matching.sort((left, right) => languageOrder.compare(left.person, right.person) || left.id - right.id);
  }
  const pages = Math.max(1, Math.ceil(matching.length / directoryPageSize));
  directoryPage = Math.max(0, Math.min(pages - 1, directoryPage));
  const start = directoryPage * directoryPageSize;
  const page = matching.slice(start, start + directoryPageSize);
  signGrid.replaceChildren(...page.map(makeSign));

  const showsSample = matching.some(home => home.sample);
  byId('directory-status').textContent = matching.length
    ? `${(start + 1).toLocaleString('ko')}–${(start + page.length).toLocaleString('ko')} / ${matching.length.toLocaleString('ko')}${showsSample ? '개 팻말' : '명'}`
    : '0명';
  const disclosure = byId('sample-disclosure');
  disclosure.hidden = !showsSample;
  disclosure.textContent = content.contributors.length ? '일부 팻말에는 예시 이름이 표시됩니다.' : '현재 팻말은 예시 이름입니다.';
  const empty = byId('empty-directory');
  empty.hidden = page.length > 0;
  empty.textContent = roster.length ? '일치하는 이름이나 집 번호가 없습니다.' : '등록된 이름이 없습니다.';

  const options = document.createDocumentFragment();
  for (let number = 0; number < pages; number++) {
    const option = document.createElement('option');
    option.value = number;
    option.textContent = `${number + 1} / ${pages}`;
    options.append(option);
  }
  directoryPageSelect.replaceChildren(options);
  directoryPageSelect.value = directoryPage;
  directoryPageSelect.disabled = pages < 2;
  byId('directory-prev').disabled = directoryPage === 0;
  byId('directory-next').disabled = directoryPage + 1 >= pages;
}

function fitDirectory() {
  if (currentRoute !== 'directory' || !signArea.clientHeight) return;
  const style = getComputedStyle(signGrid);
  const columns = Number(style.getPropertyValue('--sign-columns').trim());
  const rowHeight = parseFloat(style.getPropertyValue('--sign-height'));
  const gap = parseFloat(style.getPropertyValue('--sign-gap'));
  const fit = columns * Math.max(1, Math.floor((signArea.clientHeight + gap) / (rowHeight + gap)));
  if (fit === directoryPageSize) return;
  directoryPage = Math.floor(directoryPage * directoryPageSize / fit);
  directoryPageSize = fit;
  renderDirectory();
}

new ResizeObserver(fitDirectory).observe(signArea);

function filterDirectory() {
  directoryPage = 0;
  renderDirectory();
}

onCommittedInput(directoryInput, filterDirectory);
byId('directory-village').addEventListener('change', filterDirectory);
byId('directory-sort').addEventListener('change', filterDirectory);
byId('directory-prev').addEventListener('click', () => { directoryPage--; renderDirectory(); });
byId('directory-next').addEventListener('click', () => { directoryPage++; renderDirectory(); });
directoryPageSelect.addEventListener('change', () => { directoryPage = Number(directoryPageSelect.value); renderDirectory(); });

function closeMenu(returnFocus = false) {
  menu.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
  if (returnFocus) menuButton.focus();
}

menuButton.addEventListener('click', () => {
  if (!menu.hidden) {
    closeMenu();
    return;
  }
  menu.hidden = false;
  menuButton.setAttribute('aria-expanded', 'true');
});
document.addEventListener('click', event => {
  if (!menu.hidden && !menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) closeMenu(true);
});

function routeFromLocation() {
  const view = new URLSearchParams(location.search).get('view');
  return view === 'directory' ? 'directory' : 'world';
}

function showRoute(route, moveFocus) {
  currentRoute = route;
  for (const [name, view] of Object.entries(routes)) {
    view.element.hidden = route !== name;
  }
  closeMenu();
  document.querySelectorAll('a[data-route]').forEach(link => {
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  applyVillageLabels();
  if (route === 'world') sizeWorld();
  if (route === 'directory') {
    fitDirectory();
    renderDirectory();
  }
  if (moveFocus) routes[route].element.focus({ preventScroll: true });
}

function navigate(route) {
  if (route !== currentRoute) history.pushState(null, '', routes[route].url);
  showRoute(route, true);
}

document.querySelectorAll('a[data-route]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(link.dataset.route);
  });
});
window.addEventListener('popstate', () => showRoute(routeFromLocation(), true));

function renderSearch() {
  const matches = findHomes(homes, searchInput.value);
  const page = matches.slice(0, searchLimit);
  results.replaceChildren(...page.map(home => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'search-result';
    const name = document.createElement('span');
    name.textContent = home.title;
    const details = document.createElement('small');
    details.textContent = `${numberLabel(home.id)}호 · ${content.villages[home.village].title} ↗`;
    button.append(name, details);
    button.addEventListener('click', () => openHome(home));
    return button;
  }));
  byId('result-count').textContent = `${matches.length.toLocaleString('ko')}개의 집`;
  moreResults.hidden = matches.length <= searchLimit;
  if (!page.length) results.textContent = '검색 결과가 없어요. 이름이나 집 번호를 다시 확인해 주세요.';
}

function updateSearch() {
  searchLimit = 8;
  results.scrollTop = 0;
  renderSearch();
}

function openSearch() {
  closeMenu();
  updateSearch();
  searchDialog.showModal();
}

function locate(home) {
  if (currentRoute !== 'world') navigate('world');
  switchVillage(home.village, cameraForHome(villages[home.village].layout, home.position));
  return onScreenHomes.get(home.id);
}

function openHome(home, invoker) {
  if (searchDialog.open) searchDialog.close();
  activeHouse = home;
  if (currentRoute === 'world') {
    lastFocus = onScreenHomes.get(home.id) ?? locate(home);
  } else {
    lastFocus = invoker ?? document.activeElement;
  }
  const floor = floorForHome(villages[home.village].layout, home.position);
  byId('home-village').textContent = `${content.villages[home.village].title} · ${floor}층 · ${numberLabel(home.id)}호`;
  byId('home-title').textContent = home.title;
  const note = byId('home-note');
  note.textContent = home.note;
  note.hidden = !home.note;
  byId('home-return').textContent = currentRoute === 'directory' ? '명단으로 돌아가기 ↗' : '닫기 ↗';
  if (currentRoute === 'world') byId('home-return').textContent = '마을로 돌아가기 ↗';
  byId('home-locate').hidden = currentRoute === 'world';
  byId('room-image').src = `assets/world/${home.village}-interior.webp`;
  roomOrnament.hidden = !home.ornament;
  roomOrnament.replaceChildren();
  if (home.ornament) {
    roomOrnament.dataset.village = home.village;
    roomOrnament.dataset.ornament = home.ornament;
    roomOrnament.setAttribute('aria-label', `${ORNAMENT_LABELS[home.ornament]} 자세히 보기`);
    roomOrnament.append(createOrnament(home.ornament));
  }
  homeDialog.showModal();
}

byId('search-open').addEventListener('click', openSearch);
byId('welcome-search').addEventListener('click', openSearch);
onCommittedInput(searchInput, updateSearch, searchDialog);
moreResults.addEventListener('click', () => {
  const previousLimit = searchLimit;
  searchLimit += 20;
  renderSearch();
  results.children[previousLimit]?.focus();
});
roomOrnament.addEventListener('click', () => {
  const ornament = activeHouse?.ornament;
  if (!ornament) return;
  byId('ornament-title').textContent = ORNAMENT_LABELS[ornament];
  byId('ornament-preview').replaceChildren(createOrnament(ornament));
  ornamentDialog.showModal();
});
ornamentDialog.addEventListener('close', () => byId('ornament-preview').replaceChildren());
for (const dialog of [searchDialog, homeDialog, ornamentDialog]) {
  dialog.addEventListener('click', event => {
    if (dialog !== event.target) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
homeDialog.addEventListener('close', () => {
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  roomOrnament.replaceChildren();
  activeHouse = null;
  lastFocus = null;
});
byId('home-locate').addEventListener('click', () => {
  const home = activeHouse;
  if (!home) return;
  homeDialog.close();
  lastFocus = locate(home);
});

const brandTitle = byId('brand-title');
brandTitle.textContent = content.siteTitle;
brandTitle.title = content.siteTitle;
document.title = content.siteTitle + ' | KOMKED';
showRoute(routeFromLocation(), false);
