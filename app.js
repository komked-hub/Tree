import {
  ORNAMENT_LABELS, VILLAGES, createHomes, findHomes, loadDraft, loadPublished,
  numberLabel, onCommittedInput,
} from './content.js';
import { createOrnament } from './ornaments.js';
import {
  WORLD_WIDTH, CAMERA_HEIGHT, cameraForFloor, cameraForHome,
  createLayout, createWorld, floorAt, visiblePlaces,
} from './world.js';

const byId = id => document.getElementById(id);
const routes = {
  world: { element: byId('explorer'), url: './' },
  directory: { element: byId('directory-view'), url: '?view=directory' },
};
const villageExplorationEnabled = false;
const supporterKinds = {
  forest: '개인 후원자',
  prayer: '기관 후원자',
};
const atlasColumns = 13;
const atlasRows = 5;
const atlasSize = atlasColumns * atlasRows;
const languageOrder = new Intl.Collator('ko', { numeric: true });
const growthStages = ['sprout', 'sapling', 'zelkova', 'woodland'];
const growthRank = new Map(growthStages.map((stage, index) => [stage, index]));

const explorer = routes.world.element;
const directoryView = routes.directory.element;
const frame = byId('scene-frame');
const scene = byId('scene');
const houses = byId('houses');
const floorPicker = byId('floor-picker');
const floorSlider = byId('floor-slider');
const sceneCaption = byId('scene-caption');
const searchOpen = byId('search-open');
const searchDialog = byId('search-dialog');
const searchInput = byId('search-input');
const results = byId('results');
const moreResults = byId('more-results');
const homeDialog = byId('home-dialog');
const roomOrnament = byId('room-ornament');
const ornamentDialog = byId('ornament-dialog');
const menuButton = byId('menu-button');
const menu = byId('main-menu');
const signGrid = byId('sign-grid');
const directoryInput = byId('directory-search');
const directoryScopes = [...document.querySelectorAll('[data-directory-scope]')];
const directorySort = byId('directory-sort');
const siteHeader = document.querySelector('.site-header');
const loadView = byId('load-view');
const routeLinks = [...document.querySelectorAll('a[data-route]')];

const cameraByVillage = { forest: 0, prayer: 0 };
const onScreenHomes = new Map();
const openDialogs = [];
const directoryState = new Map();
const dialogSession = String(Date.now());
let currentVillage = 'forest';
let cameraY = 0;
let scrollScale = 1;
let scrollFrame = null;
let currentRoute = null;
let activeHouse = null;
let locatedHouse = null;
let currentRoster = 'regular';
let directoryScope = 'all';
let closingDialog = false;
let searchLimit = 8;

function waitForRoster() {
  const retry = byId('load-retry');
  const message = byId('load-message');
  return new Promise(resolve => {
    async function attempt() {
      retry.hidden = true;
      message.textContent = '후원자 명단을 불러오고 있습니다…';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        resolve(await loadPublished({ signal: controller.signal, strict: true }));
        retry.removeEventListener('click', attempt);
      } catch {
        message.textContent = '후원자 명단을 불러오지 못했습니다. 연결을 확인하고 다시 불러와 주세요.';
        retry.hidden = false;
      } finally {
        clearTimeout(timeout);
      }
    }
    retry.addEventListener('click', attempt);
    attempt();
  });
}

async function loadSupporterUpdates() {
  try {
    const response = await fetch('./api/supporters', { signal: AbortSignal.timeout(2500) });
    if (response.ok) return (await response.json()).updates;
  } catch {
    // A temporary account service outage leaves the published directory available.
  }
}

const [published, updates] = await Promise.all([waitForRoster(), loadSupporterUpdates()]);
const content = loadDraft(published.revision) ?? published;
const directoryRosters = {
  regular: { label: '정기 후원자', detailLabel: '정기후원자' },
  camp: { label: '캠프 후원자', detailLabel: '캠프후원자' },
};
const homesByRoster = {};

function updateDirectoryHomes(changes) {
  for (const [key, roster] of Object.entries(directoryRosters)) {
    const base = key === 'camp' ? content.campContributors : content.contributors;
    const records = new Map(base.map(entry => [entry.id, entry]));
    for (const entry of changes?.[key] ?? []) records.set(entry.id, entry);
    roster.homes = createHomes({
      ...content,
      contributors: [...records.values()].sort((first, second) => first.id - second.id),
      sampleNames: key === 'regular' && content.sampleNames,
    });
    homesByRoster[key] = new Map(roster.homes.map(home => [home.id, home]));
  }
}

updateDirectoryHomes(updates);
const homes = directoryRosters.regular.homes;
document.addEventListener('supporters-updated', event => {
  updateDirectoryHomes(event.detail);
  if (currentRoute === 'directory') renderDirectory();
});
const villages = Object.fromEntries(VILLAGES.map(village => {
  const villageHomes = homes.filter(home => home.village === village);
  return [village, { houses: villageHomes, layout: createLayout(villageHomes.length) }];
}));
const world = villageExplorationEnabled ? createWorld(byId('world-canvas'), () => {
  if (currentRoute === 'world') world.draw(currentVillage, villages[currentVillage].layout, cameraY);
}) : null;

function makeHomeButton(home) {
  const index = home.position % atlasSize;
  const atlas = Math.floor(home.position / atlasSize) + 1;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'house';
  button.dataset.home = home.id;
  button.setAttribute('aria-label', `${home.title} ${numberLabel(home.id)}호 방문`);
  button.setAttribute('aria-haspopup', 'dialog');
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
    const vertical = (y - Math.round(cameraY)) / CAMERA_HEIGHT;
    button.style.setProperty('--y', `${vertical * 100}%`);
    button.tabIndex = vertical < .02 || vertical > 1.09 ? -1 : 0;
    const located = home === locatedHouse;
    button.toggleAttribute('data-located', located);
    if (located) button.setAttribute('aria-current', 'location');
    else button.removeAttribute('aria-current');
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
    const first = numberLabel(seats[places[0].position].id);
    const last = numberLabel(seats[places.at(-1).position].id);
    range = first === last ? `${first}호` : `${first}–${last}호`;
  }

  floorPicker.value = height;
  byId('floor-range').textContent = range;
  const showsLocation = locatedHouse && onScreenHomes.has(locatedHouse.id);
  sceneCaption.toggleAttribute('data-located', !!showsLocation);
  sceneCaption.textContent = showsLocation
    ? `${numberLabel(locatedHouse.id)}호 · 찾은 집`
    : lawn ? '층을 선택해 나무로 돌아갈 수 있어요.' : '집을 눌러 방문 · 스크롤로 층 이동';
  byId('floor-up').disabled = floor === 0;
  byId('floor-down').disabled = lawn;
  byId('jump-top').disabled = floor === 0;
  byId('jump-ground').disabled = lawn;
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

if (villageExplorationEnabled) {
  const worldResize = new ResizeObserver(() => sizeWorld());
  worldResize.observe(explorer);
  worldResize.observe(frame);
}

function applyVillageLabels() {
  const village = content.villages[currentVillage];
  scene.dataset.village = currentVillage;
  byId('village-title').textContent = village.title;
  byId('village-description').textContent = village.description;
  byId('village-audience').textContent = `${supporterKinds[currentVillage]}의 집`;
}

function prepareFloorPicker(layout) {
  if (floorPicker.options.length !== layout.floors + 1) {
    const choices = Array.from({ length: layout.floors + 1 }, (_, index) => {
      const floor = layout.floors - index;
      const label = floor === 0 ? '잔디 광장'
        : index === 0 ? `${floor}층 · 꼭대기` : `${floor}층`;
      return new Option(label, floor);
    });
    floorPicker.replaceChildren(...choices);
  }
  floorPicker.disabled = !layout.floors;
}

function stepFloor(direction) {
  const layout = villages[currentVillage].layout;
  goToCamera(cameraForFloor(layout, floorAt(layout, cameraY) + direction));
}
byId('floor-up').addEventListener('click', () => stepFloor(-1));
byId('floor-down').addEventListener('click', () => stepFloor(1));
byId('jump-top').addEventListener('click', () => goToCamera(0));
byId('jump-ground').addEventListener('click', () => goToCamera(villages[currentVillage].layout.groundY));
function goToSelectedFloor(event) {
  const layout = villages[currentVillage].layout;
  goToCamera(cameraForFloor(layout, layout.floors - Number(event.currentTarget.value)));
}
floorSlider.addEventListener('input', goToSelectedFloor);
floorPicker.addEventListener('change', goToSelectedFloor);
explorer.addEventListener('keydown', event => {
  if (event.target !== explorer || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'PageUp') stepFloor(-1);
  else if (event.key === 'PageDown') stepFloor(1);
  else if (event.key === 'Home') goToCamera(0);
  else if (event.key === 'End') goToCamera(villages[currentVillage].layout.groundY);
  else return;
  event.preventDefault();
});

function writeHomeName(label, home, text) {
  const organization = home.village === 'prayer' && text.match(/^(.*?)(\([^()]*\))$/u);
  label.textContent = organization ? organization[1] : text;
  if (organization) {
    const representative = document.createElement('span');
    representative.className = 'name-representative';
    representative.textContent = organization[2];
    label.append(representative);
  }
  return organization ? organization[1].length : text.length;
}

function makeSign(home) {
  const sign = document.createElement('button');
  sign.type = 'button';
  sign.className = 'wood-sign';
  sign.dataset.signVillage = home.village;
  sign.dataset.signHome = home.id;
  sign.setAttribute('aria-haspopup', 'dialog');
  sign.setAttribute('aria-label', home.sample ? `${home.person}, 예시 이름` : home.person);
  sign.title = home.person;
  const name = document.createElement('span');
  name.className = 'sign-name';
  const nameLength = writeHomeName(name, home, home.person);
  if (home.village === 'prayer' && nameLength >= 12) sign.classList.add('long-sign-title');
  sign.append(name);
  return sign;
}

signGrid.addEventListener('click', event => {
  const sign = event.target.closest('[data-sign-home]');
  if (sign) openHome(homesByRoster[currentRoster].get(Number(sign.dataset.signHome)), sign);
});

function renderDirectory() {
  const { label, homes: registered } = directoryRosters[currentRoster];
  const scoped = directoryScope === 'all' ? registered : registered.filter(home => home.village === directoryScope);
  for (const button of directoryScopes) {
    const scope = button.dataset.directoryScope;
    const count = scope === 'all' ? registered.length : registered.filter(home => home.village === scope).length;
    button.querySelector('span').textContent = count.toLocaleString('ko');
    button.setAttribute('aria-pressed', String(scope === directoryScope));
  }
  const query = directoryInput.value.trim();
  const byGrowth = directorySort.value === 'growth';
  const matching = [...findHomes(scoped, query, { nameOnly: true })].sort((left, right) => {
    const groupDifference = byGrowth
      ? (growthRank.get(left.ornament) ?? growthRank.size) - (growthRank.get(right.ornament) ?? growthRank.size)
      : VILLAGES.indexOf(left.village) - VILLAGES.indexOf(right.village);
    return groupDifference || languageOrder.compare(left.person, right.person) || left.id - right.id;
  });
  const signs = document.createDocumentFragment();
  for (const home of matching) signs.append(makeSign(home));
  signGrid.replaceChildren(signs);

  const showsSample = matching.some(home => home.sample);
  byId('directory-clear').hidden = !query;
  const count = matching.length.toLocaleString('ko');
  byId('directory-status').textContent = query ? `검색 결과 ${count}개` : `후원자 팻말 ${count}개`;
  byId('growth-sequence').hidden = !byGrowth || !matching.length;
  const disclosure = byId('sample-disclosure');
  disclosure.hidden = !showsSample;
  disclosure.textContent = content.contributors.length ? '일부 팻말에는 예시 이름이 표시됩니다.' : '현재 팻말은 예시 이름입니다.';
  byId('empty-directory').hidden = matching.length > 0;
  byId('empty-directory-message').textContent = registered.length
    ? '이 조건에 맞는 팻말이 없습니다. 검색어와 후원자 구분을 확인해 주세요.'
    : `${label} 명단이 아직 등록되지 않았습니다.`;
  byId('directory-reset').hidden = !query && directoryScope === 'all';
}

function filterDirectory() {
  renderDirectory();
  directoryView.scrollTop = 0;
}

onCommittedInput(directoryInput, filterDirectory);
for (const button of directoryScopes) {
  const scope = button.dataset.directoryScope;
  button.addEventListener('click', () => {
    if (directoryScope === scope) return;
    directoryScope = scope;
    filterDirectory();
  });
}
directorySort.addEventListener('change', filterDirectory);

function clearDirectoryQuery() {
  directoryInput.value = '';
  filterDirectory();
  directoryInput.focus();
}

byId('directory-clear').addEventListener('click', clearDirectoryQuery);
byId('directory-reset').addEventListener('click', () => {
  directoryScope = 'all';
  clearDirectoryQuery();
});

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
  menu.querySelector('a').focus();
});
document.addEventListener('click', event => {
  if (!menu.hidden && !menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) closeMenu(true);
});

function viewFromLocation() {
  const params = new URLSearchParams(location.search);
  if (!villageExplorationEnabled || params.get('view') === 'directory') {
    return { route: 'directory', roster: params.get('list') === 'camp' ? 'camp' : 'regular' };
  }
  const houseId = params.get('house') ?? '';
  const home = /^\d{1,6}$/u.test(houseId)
    ? homesByRoster.regular.get(Number(houseId)) ?? null
    : null;
  return {
    route: 'world',
    village: home?.village ?? (params.get('village') === 'prayer' ? 'prayer' : 'forest'),
    home,
  };
}

function routeUrl({ route, roster = 'regular', village = currentVillage, home = null }) {
  if (route === 'directory') {
    return roster === 'camp' ? `${routes.directory.url}&list=camp` : routes.directory.url;
  }
  const params = new URLSearchParams();
  if (village === 'prayer') params.set('village', village);
  if (home) params.set('house', home.id);
  const query = params.toString();
  return query ? '?' + query : routes.world.url;
}

function linkDestination(link) {
  return { route: link.dataset.route, roster: link.dataset.roster };
}

function isCurrentDestination({ route, roster = 'regular', village = currentVillage, home = null }) {
  return route === currentRoute && (route === 'directory' ? roster === currentRoster
    : village === currentVillage && home === locatedHouse);
}

function showRoute({ route, roster = 'regular', village = currentVillage, home = null }, moveFocus) {
  if (currentRoute === 'directory') {
    directoryState.set(currentRoster, {
      query: directoryInput.value, sort: directorySort.value, scope: directoryScope, scroll: directoryView.scrollTop,
    });
  }
  currentRoute = route;
  locatedHouse = home;
  if (route === 'directory') currentRoster = roster;
  if (route === 'world') {
    currentVillage = village;
    if (home) cameraByVillage[village] = cameraForHome(villages[village].layout, home.position);
  }
  for (const [name, view] of Object.entries(routes)) view.element.hidden = route !== name;
  closeMenu();
  for (const link of routeLinks) {
    const destination = linkDestination(link);
    link.setAttribute('href', routeUrl(destination));
    const selected = route === destination.route && (!destination.roster || destination.roster === currentRoster);
    if (selected && !link.classList.contains('brand')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  byId('skip-content').setAttribute('href', '#' + routes[route].element.id);
  const searchLabel = route === 'directory' ? '명단 검색' : '집 찾기';
  byId('search-open-label').textContent = searchLabel;
  searchOpen.setAttribute('aria-label', searchLabel);
  if (route === 'world') searchOpen.setAttribute('aria-haspopup', 'dialog');
  else searchOpen.removeAttribute('aria-haspopup');
  if (route === 'world') {
    applyVillageLabels();
    document.title = content.siteTitle + ' | KOMKED';
    prepareFloorPicker(villages[currentVillage].layout);
    sizeWorld();
  } else {
    const label = directoryRosters[currentRoster].label;
    document.title = `${label} | ${content.siteTitle}`;
    byId('directory-title').textContent = label;
    const saved = directoryState.get(currentRoster);
    directoryInput.value = saved?.query ?? '';
    directorySort.value = saved?.sort ?? 'name';
    directoryScope = saved?.scope ?? 'all';
    renderDirectory();
    directoryView.scrollTop = saved?.scroll ?? 0;
  }
  if (moveFocus) (onScreenHomes.get(home?.id) ?? routes[route].element).focus({ preventScroll: true });
}

function navigate(destination) {
  if (destination.route === 'world' && !villageExplorationEnabled) return;
  if (isCurrentDestination(destination) && !openDialogs.length) {
    if (!menu.hidden) closeMenu(true);
    return;
  }
  history.pushState(null, '', routeUrl(destination));
  syncDialogs([], null, false);
  showRoute(destination, true);
}

for (const link of routeLinks) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(linkDestination(link));
  });
}
byId('skip-content').addEventListener('click', event => {
  event.preventDefault();
  routes[currentRoute].element.focus({ preventScroll: true });
});

function renderSearch() {
  const query = searchInput.value.trim();
  const matches = query ? findHomes(homes, query) : [];
  const page = matches.slice(0, searchLimit);
  results.replaceChildren(...page.map(home => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'search-result';
    button.dataset.searchHome = home.id;
    button.setAttribute('aria-haspopup', 'dialog');
    const name = document.createElement('span');
    name.textContent = home.title;
    const details = document.createElement('small');
    details.textContent = numberLabel(home.id) + '호 · ' + content.villages[home.village].title;
    button.append(name, details);
    button.addEventListener('click', () => openHome(home, button));
    return button;
  }));
  byId('result-count').textContent = query
    ? matches.length.toLocaleString('ko') + '개 결과'
    : '';
  byId('search-clear').hidden = !query;
  byId('search-empty').hidden = !query || !!matches.length;
  moreResults.hidden = matches.length <= searchLimit;
}

function updateSearch() {
  searchLimit = 8;
  results.scrollTop = 0;
  renderSearch();
}

function clearSearch() {
  searchInput.value = '';
  updateSearch();
  searchInput.focus();
}

function openSearch(trigger) {
  closeMenu();
  if (currentRoute === 'directory') {
    directoryView.scrollTop = 0;
    directoryInput.focus({ preventScroll: true });
    return;
  }
  pushDialog({ type: 'search' }, trigger);
}

function openHome(home, invoker) {
  const roster = currentRoute === 'directory' ? currentRoster : 'regular';
  pushDialog({ type: 'room', id: home.id, roster }, invoker);
}

function prepareHome(home, roster) {
  activeHouse = home;
  byId('home-category').textContent = directoryRosters[roster].detailLabel;
  writeHomeName(byId('home-title'), home, home.person);
  byId('home-note').textContent = home.note || 'KOMKED와 함께해 주셔서 감사합니다.';
  const searched = openDialogs.some(entry => entry.layer.type === 'search');
  byId('home-return').textContent = searched ? '검색으로 돌아가기'
    : currentRoute === 'directory' ? '명단으로 돌아가기' : '마을로 돌아가기';
  byId('room-image').src = 'assets/world/' + home.village + '-interior.webp';
  roomOrnament.hidden = !home.ornament;
  roomOrnament.replaceChildren();
  if (home.ornament) {
    roomOrnament.dataset.village = home.village;
    roomOrnament.dataset.ornament = home.ornament;
    roomOrnament.setAttribute('aria-label', ORNAMENT_LABELS[home.ornament] + ' 확대');
    const hint = document.createElement('span');
    hint.className = 'ornament-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = '장식 확대';
    roomOrnament.append(createOrnament(home.ornament), hint);
  }
}

const dialogs = { search: searchDialog, room: homeDialog, ornament: ornamentDialog };

function layersFromHistory() {
  if (history.state?.dialogSession !== dialogSession || !Array.isArray(history.state.layers)) return [];
  return history.state.layers;
}

function dialogInvoker(layer) {
  if (layer.type === 'search') return searchOpen;
  if (layer.type === 'ornament') return roomOrnament;
  if (searchDialog.open) return results.querySelector(`[data-search-home="${layer.id}"]`) ?? searchInput;
  if (currentRoute === 'directory') return signGrid.querySelector(`[data-sign-home="${layer.id}"]`) ?? directoryInput;
  return onScreenHomes.get(layer.id) ?? explorer;
}

function syncDialogs(layers, trigger = null, restoreFocus = true) {
  let shared = 0;
  while (shared < openDialogs.length && shared < layers.length
    && openDialogs[shared].layer.type === layers[shared].type
    && openDialogs[shared].layer.id === layers[shared].id
    && openDialogs[shared].layer.roster === layers[shared].roster) shared++;

  let returnFocus;
  while (openDialogs.length > shared) {
    const { layer, invoker } = openDialogs.pop();
    dialogs[layer.type].close();
    returnFocus = invoker;
    if (layer.type === 'room') {
      activeHouse = null;
      roomOrnament.replaceChildren();
    } else if (layer.type === 'ornament') {
      byId('ornament-preview').replaceChildren();
    }
  }
  if (restoreFocus && returnFocus?.isConnected && shared === layers.length) {
    returnFocus.focus({ preventScroll: true });
  }

  for (const layer of layers.slice(shared)) {
    const invoker = trigger ?? dialogInvoker(layer);
    const dialog = dialogs[layer.type];
    if (layer.type === 'room') prepareHome(homesByRoster[layer.roster].get(layer.id), layer.roster);
    else if (layer.type === 'search') renderSearch();
    else {
      const ornament = activeHouse.ornament;
      byId('ornament-title').textContent = ORNAMENT_LABELS[ornament];
      byId('ornament-preview').replaceChildren(createOrnament(ornament));
    }
    dialog.showModal();
    openDialogs.push({ layer, invoker });
    if (layer.type === 'search') searchInput.focus();
    if (layer.type === 'room') byId('home-title').focus({ preventScroll: true });
    trigger = null;
  }
}

function pushDialog(layer, trigger) {
  if (closingDialog || openDialogs.at(-1)?.layer.type === layer.type) return;
  const layers = [...layersFromHistory(), layer];
  history.pushState({ dialogSession, layers }, '', location.href);
  syncDialogs(layers, trigger);
}

function dismissDialog() {
  if (closingDialog || !openDialogs.length) return;
  closingDialog = true;
  history.back();
}

window.addEventListener('popstate', () => {
  closingDialog = false;
  const destination = viewFromLocation();
  if (!isCurrentDestination(destination)) {
    syncDialogs([], null, false);
    showRoute(destination, true);
  }
  syncDialogs(layersFromHistory());
});

function openFirstResult(event, list) {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 || !event.currentTarget.value.trim()) return;
  const result = list.querySelector('button');
  if (result) {
    event.preventDefault();
    result.click();
  }
}

searchOpen.addEventListener('click', () => openSearch(searchOpen));
directoryInput.addEventListener('keydown', event => openFirstResult(event, signGrid));
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing
    || document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  event.preventDefault();
  const focused = document.activeElement;
  openSearch(focused && focused !== document.body ? focused : searchOpen);
});
onCommittedInput(searchInput, updateSearch, searchDialog);
searchInput.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    dismissDialog();
    return;
  }
  openFirstResult(event, results);
});
byId('search-clear').addEventListener('click', clearSearch);
byId('search-reset').addEventListener('click', clearSearch);
moreResults.addEventListener('click', () => {
  const previousLimit = searchLimit;
  searchLimit += 20;
  renderSearch();
  results.children[previousLimit]?.focus();
});
roomOrnament.addEventListener('click', () => {
  if (activeHouse?.ornament) pushDialog({ type: 'ornament' }, roomOrnament);
});
for (const dialog of Object.values(dialogs)) {
  dialog.addEventListener('submit', event => {
    if (event.target.method !== 'dialog') return;
    event.preventDefault();
    dismissDialog();
  });
  dialog.addEventListener('cancel', event => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    dismissDialog();
  });
  dialog.addEventListener('click', event => {
    if (dialog !== event.target) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom) dismissDialog();
  });
}

const brandTitle = byId('brand-title');
brandTitle.textContent = content.siteTitle;
brandTitle.title = content.siteTitle;
if (villageExplorationEnabled) brandTitle.closest('.brand').dataset.route = 'world';
const start = viewFromLocation();
const focusInitialView = loadView.contains(document.activeElement);
loadView.hidden = true;
siteHeader.inert = false;
showRoute(start, focusInitialView || !!start.home);
