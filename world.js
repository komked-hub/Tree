import { HOMES_PER_VILLAGE } from './content.js';

export const WORLD_WIDTH = 480;
export const CAMERA_HEIGHT = 318;
export const FLOOR_COUNT = 39;
const ROW_GAP = 98;
const FIRST_ROW = 117;
const ROW_COUNT = HOMES_PER_VILLAGE / 2;
const ROWS_PER_FLOOR = ROW_COUNT / FLOOR_COUNT;
const CHUNK_HEIGHT = 242;
const HOUSE_ABOVE = 78;
const HOUSE_BELOW = 12;
const LANDING_OFFSET = 29;
export const GROUND_Y = FIRST_ROW + (ROW_COUNT - 1) * ROW_GAP + 78;
const TAU = Math.PI * 2;

const palettes = {
  forest: {
    sky: '#141f2b', horizon: '#415257', mist: '#788077',
    distant: ['#414d51', '#344648', '#283d3d', '#203233', '#16282a'],
    ground: '#354436',
    bark: ['#202227', '#2d2929', '#413431', '#564138', '#705340', '#87674b'],
    leaf: ['#202f2a', '#2b4034', '#415643', '#5c6a4e', '#879367', '#aa9c62'],
    bridge: ['#292326', '#5b4537', '#80624a', '#ae8b5e', '#c6a475'],
    moon: '#d8c184',
  },
  prayer: {
    sky: '#182629', horizon: '#586454', mist: '#948571',
    distant: ['#4e5b50', '#425549', '#394d43', '#2c443a', '#233632'],
    ground: '#3c4936',
    bark: ['#232423', '#2f2c27', '#463932', '#5c4839', '#775a45', '#957251'],
    leaf: ['#292e27', '#374434', '#536043', '#72794e', '#949c62', '#baa361'],
    bridge: ['#2d2825', '#634d3a', '#8a6b4a', '#b58f5f', '#d1af77'],
    moon: '#e6cc96',
  },
};

const autumn = ['#384a3c', '#515340', '#65543d', '#985e3a', '#b27843', '#d1a358'];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, t) => a + (b - a) * t;

function randomFrom(seed) {
  let next = seed >>> 0;
  return () => {
    next = (Math.imul(next, 1664525) + 1013904223) >>> 0;
    return next / 4294967296;
  };
}

function seedFor(village, value) {
  return (village === 'prayer' ? 92623 : 50383) + value * 12761;
}

function trunkAt(village, y) {
  const phase = village === 'prayer' ? 1.25 : .35;
  const distanceToLawn = GROUND_Y - y;
  const join = clamp(distanceToLawn / 300, 0, 1);
  const x = 240 + join * (Math.sin(y / 198 + phase) * 29
    + Math.sin(y / 415 + phase * .85) * 15 + Math.sin(y / 57) * 5);
  const crown = Math.min(1, Math.max(0, y + 90) / 226);
  const root = Math.max(0, 1 - Math.max(0, distanceToLawn) / 650);
  const width = (28 + 14 * (y / GROUND_Y) + 18 * root) * (.56 + crown * .44)
    + Math.sin(y / 44 + phase) * 6 + Math.sin(y / 15) * 2;
  return { x, width };
}

function rowGeometry(village, index) {
  const random = randomFrom(seedFor(village, index));
  const y = FIRST_ROW + index * ROW_GAP;
  const axis = trunkAt(village, y + 19).x;
  const phase = index * .86 + (village === 'prayer' ? 2 : .8);
  const level = Math.sin(phase) * 23;
  const left = clamp(axis - 70 - random() * 78, 59, 178);
  const right = clamp(axis + 68 + random() * 82, 299, 423);
  return {
    y,
    points: [
      { x: Math.round(left), y: y + Math.round(level + (random() - .5) * 12), side: -1 },
      { x: Math.round(right), y: y + Math.round(-level + (random() - .5) * 12), side: 1 },
    ],
  };
}

export function homePoint(village, position) {
  const row = Math.floor(position / 2);
  return rowGeometry(village, row).points[position % 2];
}

export function cameraForHome(village, position) {
  return clamp(homePoint(village, position).y - CAMERA_HEIGHT * .65, 0, GROUND_Y);
}

export function cameraForFloor(floorIndex) {
  if (floorIndex >= FLOOR_COUNT) return GROUND_Y;
  if (floorIndex <= 0) return 0;
  return FIRST_ROW + floorIndex * ROWS_PER_FLOOR * ROW_GAP - 114;
}

export function floorAt(cameraY) {
  if (cameraY >= GROUND_Y - 58) return FLOOR_COUNT;
  const focus = cameraY + CAMERA_HEIGHT * .52;
  return clamp(Math.floor((focus - FIRST_ROW) / (ROW_GAP * ROWS_PER_FLOOR)), 0, FLOOR_COUNT - 1);
}

export function floorForHome(position) {
  return FLOOR_COUNT - Math.floor(position / 2 / ROWS_PER_FLOOR);
}

function rowsBetween(from, to) {
  const first = Math.max(0, Math.floor((from - FIRST_ROW) / ROW_GAP));
  const last = Math.min(ROW_COUNT - 1, Math.ceil((to - FIRST_ROW) / ROW_GAP));
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index);
}

export function visiblePlaces(village, cameraY) {
  const result = [];
  for (const row of rowsBetween(cameraY - HOUSE_BELOW - LANDING_OFFSET,
    cameraY + CAMERA_HEIGHT + HOUSE_ABOVE + LANDING_OFFSET)) {
    rowGeometry(village, row).points.forEach((point, side) => {
      if (point.y + HOUSE_BELOW > cameraY && point.y - HOUSE_ABOVE < cameraY + CAMERA_HEIGHT) {
        result.push({ ...point, position: row * 2 + side });
      }
    });
  }
  return result;
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function trace(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function polygon(ctx, points, color) {
  trace(ctx, points);
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, points, color, size = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.stroke();
}

function spot(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function cubic(start, bend1, bend2, end, count = 20) {
  return Array.from({ length: count + 1 }, (_, step) => {
    const t = step / count;
    const u = 1 - t;
    return start.map((value, axis) => (
      u ** 3 * value + 3 * u ** 2 * t * bend1[axis] + 3 * u * t ** 2 * bend2[axis] + t ** 3 * end[axis]
    ));
  });
}

function contour(points, width, offset = 0) {
  const edge = direction => points.map(([x, y], index) => {
    const [lx, ly] = points[Math.max(0, index - 1)];
    const [rx, ry] = points[Math.min(points.length - 1, index + 1)];
    const size = Math.hypot(rx - lx, ry - ly) || 1;
    const reach = width(index / (points.length - 1)) * direction + offset;
    return [Math.round(x - (ry - ly) / size * reach), Math.round(y + (rx - lx) / size * reach)];
  });
  return edge(1).concat(edge(-1).reverse());
}

function limb(ctx, curve, size, palette) {
  const breadth = t => Math.max(1, size * (1 - t) ** .73 + Math.sin(t * 11) * 1.5);
  polygon(ctx, contour(curve, breadth), palette.bark[0]);
  polygon(ctx, contour(curve, t => breadth(t) * .86 - .35, -.9), palette.bark[2]);
  polygon(ctx, contour(curve, t => breadth(t) * .48, -2.1), palette.bark[3]);
  const grains = [-.56, -.36, -.21, .28, .53, .7];
  grains.forEach((offset, grain) => {
    const flow = curve.map(([x, y], i) => [x, y + breadth(i / (curve.length - 1)) * offset]);
    for (let from = 3 + grain % 4; from < flow.length - 3; from += 4 + grain % 3) {
      stroke(ctx, flow.slice(from, from + 3 + grain % 2), palette.bark[grain % 3 + 2], grain % 3 ? 1 : 2);
    }
  });
}

function paintTrunk(ctx, village, palette, from, to, bark) {
  const ys = [];
  for (let y = Math.floor((from - 44) / 6) * 6; y < to + 48; y += 6) ys.push(y);
  const edges = ys.map(y => {
    const { x, width } = trunkAt(village, y);
    return { y, x, width };
  });
  const shape = (left, right) => edges.map(({ y, x, width }) => [x + width * left, y])
    .concat(edges.slice().reverse().map(({ y, x, width }) => [x + width * right, y]));
  const volume = ctx.createLinearGradient(130, 0, 348, 0);
  volume.addColorStop(0, palette.bark[0]);
  volume.addColorStop(.29, palette.bark[2]);
  volume.addColorStop(.44, palette.bark[3]);
  volume.addColorStop(.64, palette.bark[2]);
  volume.addColorStop(.88, palette.bark[0]);
  polygon(ctx, shape(-1.01, 1.02), volume);
  polygon(ctx, shape(-.75, -.28), palette.bark[3]);
  polygon(ctx, shape(.47, .94), palette.bark[1]);
  if (bark) {
    ctx.save();
    trace(ctx, shape(-1.01, 1.02));
    ctx.clip();
    ctx.globalAlpha = .43;
    ctx.globalCompositeOperation = 'soft-light';
    spot(ctx, 112, from - 2, 260, to - from + 4, ctx.createPattern(bark, 'repeat'));
    ctx.restore();
  }

  for (let y = Math.floor((from - 70) / 10) * 10; y < to + 16; y += 10) {
    const random = randomFrom(seedFor(village, y));
    const count = 4 + Math.floor(random() * 4);
    for (let grain = 0; grain < count; grain++) {
      const band = -.94 + random() * 1.85;
      const length = 9 + random() * 48;
      const sway = 1 + random() * 4;
      const tracks = Array.from({ length: 5 }, (_, i) => {
        const at = y + (length * i / 4);
        const { x, width } = trunkAt(village, at);
        return [x + width * band + Math.sin(at / 14 + grain) * sway, at];
      });
      const tone = band < 0 ? [2, 3, 4, 5] : [0, 1, 2, 3];
      stroke(ctx, tracks, palette.bark[tone[Math.floor(random() * tone.length)]], 1 + Math.floor(random() * 3));
    }
    if (Math.floor(y / 10) % 7 === 0) {
      const center = trunkAt(village, y);
      const knotX = center.x + (.37 - random() * .81) * center.width;
      ctx.beginPath();
      ctx.ellipse(knotX, y, 4.5, 9, -.28, 0, TAU);
      ctx.strokeStyle = palette.bark[4];
      ctx.lineWidth = 1;
      ctx.stroke();
      stroke(ctx, [[knotX - 1, y - 5], [knotX + 1, y - 1], [knotX, y + 4]], palette.bark[0], 2);
    }
  }
}

function lantern(ctx, x, y, length, tone = '#ffb35c') {
  const glow = ctx.createRadialGradient(x, y + length + 4, 1, x, y + length + 4, 15);
  glow.addColorStop(0, '#ffba6370');
  glow.addColorStop(.46, '#f7a04d24');
  glow.addColorStop(1, '#e69a3e00');
  spot(ctx, x - 16, y + length - 12, 32, 32, glow);
  stroke(ctx, [[x, y], [x, y + length]], '#756044');
  spot(ctx, x - 3, y + length, 7, 8, '#312a24');
  spot(ctx, x - 2, y + length + 2, 5, 5, tone);
  spot(ctx, x - 1, y + length + 2, 2, 4, '#fff0be');
  spot(ctx, x - 4, y + length + 7, 9, 1, '#ab7348');
}

function leafCluster(ctx, x, y, w, h, palette, random, sheet, variation) {
  if (sheet) {
    const frameWidth = Math.floor(sheet.width / 3);
    const frameHeight = Math.floor(sheet.height / 2);
    const frame = variation % 6;
    ctx.drawImage(sheet, (frame % 3) * frameWidth, Math.floor(frame / 3) * frameHeight,
      frameWidth, frameHeight, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
    return;
  }

  const cluster = Array.from({ length: Math.round(w * .85) }, () => {
    const theta = random() * TAU;
    const radius = Math.sqrt(random());
    return [x + Math.cos(theta) * radius * w * .48, y + Math.sin(theta) * radius * h * .42];
  });
  const shadow = [[x - .51 * w, y + h * .11], [x - .41 * w, y - h * .23], [x - .23 * w, y - h * .15],
    [x - .13 * w, y - h * .38], [x + .15 * w, y - h * .33], [x + .3 * w, y - h * .22],
    [x + .41 * w, y - h * .28], [x + .5 * w, y + h * .05], [x + .41 * w, y + h * .28],
    [x + .12 * w, y + h * .35], [x - .17 * w, y + h * .3], [x - .38 * w, y + h * .25]];
  polygon(ctx, shadow, palette.leaf[0]);
  for (const [lx, ly] of cluster) {
    const tone = ly < y ? 1 + Math.floor(random() * 4) : Math.floor(random() * 3);
    const color = palette.leaf[tone];
    const size = 2 + Math.floor(random() * 5);
    spot(ctx, lx - 1, ly, size, 2, color);
    spot(ctx, lx + 1, ly - 1, size - 2, 1, palette.leaf[Math.min(5, tone + 1)]);
    if (tone > 2 && random() < .27) spot(ctx, lx, ly + 2, 1, 1, palette.leaf[5]);
  }
}

function deck(ctx, x, y, side, palette, random) {
  const boards = palette.bridge;
  polygon(ctx, [[x - 35, y - 1], [x - 29, y - 7], [x + 28, y - 7], [x + 38, y],
    [x + 33, y + 7], [x + 22, y + 10], [x - 26, y + 9], [x - 33, y + 5]], boards[0]);
  polygon(ctx, [[x - 32, y], [x - 26, y - 5], [x + 27, y - 5], [x + 35, y],
    [x + 29, y + 5], [x - 24, y + 5]], boards[2]);
  for (let i = -27; i < 34; i += 6) {
    stroke(ctx, [[x + i + 2, y - 4], [x + i, y + 4]], boards[1]);
    spot(ctx, x + i + 2, y + (i % 2) - 1, 3, 1, boards[3]);
  }
  for (let i = 0; i < 26; i++) {
    const dx = (random() - .5) * 65;
    const dy = random() * 5;
    if (Math.abs(dx) < 22 && random() > .32) continue;
    const green = palette.leaf[2 + i % 3];
    spot(ctx, x + dx, y + dy + 4, 3 + i % 4, 2, green);
    if (i % 4 === 0) {
      spot(ctx, x + dx + 1, y + dy + 2, 2, 1, i % 3 ? '#ca8d62' : '#ddbe7b');
      stroke(ctx, [[x + dx, y + dy + 5], [x + dx + side * 2, y + dy + 10 + i % 5]], green);
    }
  }
  for (const post of [-29, 29]) {
    spot(ctx, x + post, y - 11, 2, 12, boards[1]);
    spot(ctx, x + post, y - 11, 2, 1, boards[4]);
  }
}

function plankPath(ctx, points, palette, rail = true) {
  const boards = palette.bridge;
  const minW = 13;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const w = minW + (i % 3 === 0 ? 2 : 0);
    const x0 = x - w / 2;
    spot(ctx, x0 - 2, y + 1, w + 4, 5, boards[0]);
    spot(ctx, x0, y, w, 3, (i % 3 === 0 ? boards[1] : boards[2]));
    spot(ctx, x0 + 1, y, w - 2, 1, (i % 2 ? boards[3] : boards[2]));
    spot(ctx, x + 1, y + 2, 2, 1, boards[1]);
  }
  if (!rail) return;
  for (const sign of [-1, 1]) {
    const rope = points.map(([x, y]) => [x + sign * 7, y - 7]);
    stroke(ctx, rope, boards[0], 2);
    stroke(ctx, rope, boards[2]);
    for (let i = 1; i < points.length; i += 4) {
      const [x, y] = points[i];
      spot(ctx, x + sign * 7 - 1, y - 9, 2, 11, boards[1]);
      spot(ctx, x + sign * 7 - 1, y - 9, 2, 1, boards[3]);
    }
  }
}

function interiorStair(village, row, y) {
  const shift = row % 2 ? -18 : 17;
  return [trunkAt(village, y).x + shift, y];
}

function drawStair(ctx, village, row, geometry, palette) {
  const start = interiorStair(village, row, geometry.y + 17);
  const end = interiorStair(village, row + 1, geometry.y + ROW_GAP + 17);
  const sweep = row % 2 ? -9 : 13;
  const curve = cubic(start, [start[0] + sweep, start[1] + 24], [end[0] - sweep, end[1] - 20], end, 17);
  plankPath(ctx, curve, palette);
  spot(ctx, start[0] - 14, start[1] - 2, 28, 5, palette.bridge[1]);
  spot(ctx, start[0] - 12, start[1] - 3, 24, 1, palette.bridge[3]);
  if (row % 2 === 0) lantern(ctx, start[0] + 13, start[1] + 7, 8);
}

function hangingWalk(ctx, from, to, sag, palette) {
  const rope = [];
  const leftRail = [];
  const count = Math.max(1, Math.ceil(Math.abs(to[0] - from[0]) / 5));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = lerp(from[0], to[0], t);
    const y = lerp(from[1], to[1], t) + Math.sin(t * Math.PI) * sag;
    rope.push([x, y]);
    leftRail.push([x, y - 9 - Math.sin(t * Math.PI)]);
  }
  stroke(ctx, rope, palette.bridge[0], 5);
  stroke(ctx, leftRail, palette.bridge[0], 2);
  stroke(ctx, leftRail, palette.bridge[2]);
  rope.forEach(([x, y], index) => {
    spot(ctx, x - 2, y - 1, 4, 3, palette.bridge[index % 3 ? 2 : 3]);
    if (index % 2 === 0) stroke(ctx, [[x, y - 8], [x, y + 1]], palette.bridge[1]);
    if (index % 6 === 0) spot(ctx, x - 1, y - 11, 2, 13, palette.bridge[3]);
  });
}

function drawBranches(ctx, village, row, geometry, palette) {
  for (const { x, y, side } of geometry.points) {
    const twist = Math.sin(row * .44 + side * 1.75);
    const joinY = y + 36 + twist * 19;
    const axis = trunkAt(village, joinY).x;
    const curve = cubic([axis - side * 5, joinY], [axis + side * 32, y + 52 - twist * 12],
      [x - side * (42 + twist * 14), y - 17 + twist * 9], [x + side * (45 + twist * 15), y - 11], 26);
    limb(ctx, curve, 15 + (row * 3 + (side > 0 ? 8 : 0)) % 12, palette);
    const outer = cubic([x - side * 17, y + 7], [x + side * 8, y - 23],
      [x + side * 19, y - 25], [x + side * (37 + twist * 21), y - 36 - row % 4 * 4], 16);
    limb(ctx, outer, 6 + (row % 5), palette);
  }
}

function drawLandings(ctx, village, row, geometry, palette, foliage) {
  const random = randomFrom(seedFor(village, row * 23 + 91));
  const middle = interiorStair(village, row, geometry.y + 17);
  geometry.points.forEach(({ x, y, side }, index) => {
    hangingWalk(ctx, [x - side * 24, y + 1], middle, 5 + row % 4 * 2, palette);
    deck(ctx, x, y, side, palette, random);
    lantern(ctx, x + side * (22 + row % 6), y + 7, 9 + index * 4 + row % 5, row % 3 ? '#ffc477' : '#f5a456');
    const edge = x + side * (42 + row % 5 * 6);
    const width = 62 + random() * 64;
    leafCluster(ctx, edge, y - 23 - random() * 29, width, 34 + random() * 29,
      palette, random, foliage, row * 5 + index);
    leafCluster(ctx, x + side * (31 + row % 12), y + 10 + (row % 4) * 4, 46 + random() * 28, 24,
      palette, random, foliage, row + index + 1);
    const vine = x + side * (18 + row % 10);
    const trail = 12 + row % 17;
    stroke(ctx, [[vine, y + 6], [vine + side * 2, y + 14], [vine + side * 5, y + trail + 7]], palette.leaf[1], 2);
    for (let step = 3; step < trail; step += 4) {
      const start = vine + (step % 3) * side;
      spot(ctx, start - 1, y + 8 + step, 3, 2, palette.leaf[3 + (step % 2)]);
    }
  });
}

function drawCrown(ctx, village, palette, foliage) {
  const random = randomFrom(seedFor(village, 82));
  const points = [[51, 63], [106, 42], [150, 25], [199, 18], [256, 21],
    [310, 33], [367, 44], [419, 62], [475, 69], [2, 86], [225, 51], [283, 54]];
  for (const [index, [x, y]] of points.entries()) {
    limb(ctx, cubic([235, 103], [224, 68], [x, y + 20], [x, y], 18), 12, palette);
    leafCluster(ctx, x, y - 8, 91 + random() * 62, 38 + random() * 27, palette, random, foliage, index);
    if (index % 3 === 0) lantern(ctx, x + 6, y + 11, 14 + index % 6);
  }
}

function background(village) {
  const palette = palettes[village];
  const canvas = makeCanvas(WORLD_WIDTH, CAMERA_HEIGHT + 55);
  const ctx = canvas.getContext('2d');
  const glow = ctx.createLinearGradient(0, 0, 0, canvas.height);
  glow.addColorStop(0, palette.sky);
  glow.addColorStop(.66, palette.horizon);
  glow.addColorStop(1, palette.distant[4]);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const random = randomFrom(seedFor(village, 83));
  for (let index = 0; index < 170; index++) {
    const x = random() * WORLD_WIDTH;
    const y = random() * 212;
    ctx.globalAlpha = index % 15 === 0 ? .57 : .12 + random() * .24;
    spot(ctx, x, y, index % 15 === 0 ? 2 : 1, 1, palette.moon);
  }
  ctx.globalAlpha = 1;
  for (let layer = 0; layer < 5; layer++) {
    const y = 178 + layer * 30;
    const tone = palette.distant[layer];
    const ridge = [[-8, canvas.height]];
    for (let x = -8; x <= WORLD_WIDTH + 8; x += 12) {
      ridge.push([x, y + Math.sin(x * .014 + layer) * (23 - layer * 2)
        + random() * 14 + Math.sin(x * .049) * 5]);
    }
    ridge.push([WORLD_WIDTH + 8, canvas.height]);
    polygon(ctx, ridge, tone);
    for (let x = -12; x < WORLD_WIDTH + 12; x += 6 + Math.round(random() * 10)) {
      const base = y + 3 + Math.sin(x * .014 + layer) * (23 - layer * 2);
      const h = 17 + random() * (12 + layer * 4);
      for (let step = 0; step < 3; step++) {
        const w = h * (.16 + .041 * step);
        polygon(ctx, [[x, base - h + step * (h / 5)], [x - w, base + step * 3], [x + w, base + step * 3]], tone);
      }
      spot(ctx, x - 1, base + 1, 2, 11, tone);
    }
  }
  ctx.globalAlpha = .1;
  for (let i = 0; i < 34; i++) {
    spot(ctx, 13 + random() * 435, 142 + random() * 173, 12 + random() * 70, 1, palette.mist);
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function fallbackLawn(village) {
  const palette = palettes[village];
  const canvas = makeCanvas(WORLD_WIDTH, CAMERA_HEIGHT);
  const ctx = canvas.getContext('2d');
  const random = randomFrom(seedFor(village, 291));
  const tone = { ...palette, leaf: autumn };
  ctx.drawImage(background(village), 0, 0);
  for (const [x, y, w, h] of [[36, 72, 160, 108], [96, 51, 118, 80], [372, 82, 152, 114],
    [442, 35, 135, 85], [167, 77, 103, 64], [323, 59, 115, 73]]) {
    leafCluster(ctx, x, y, w, h, tone, random, null, 0);
  }
  const meadow = [[0, 220], [73, 207], [147, 196], [218, 206], [277, 197], [336, 215],
    [404, 198], [480, 199], [480, 318], [0, 318]];
  polygon(ctx, meadow, palette.ground);
  polygon(ctx, meadow.map(([x, y]) => [x, y < 318 ? y + 20 + Math.sin(x / 47) * 8 : y]), '#535f42');
  const path = [[188, 318], [199, 292], [235, 263], [242, 241], [239, 226], [233, 208], [218, 196]];
  stroke(ctx, path, '#927553', 34);
  stroke(ctx, path, '#ab8557', 20);
  for (const [side, turnout] of [[-1, 92], [1, 389]]) {
    const root = cubic([240, 17], [240 + side * 31, 150], [turnout, 177], [turnout + side * 45, 236], 33);
    limb(ctx, root, 52, palette);
    limb(ctx, cubic([245, 88], [241 + side * 35, 168], [236 + side * 87, 196], [236 + side * 101, 244], 27), 26, palette);
  }
  limb(ctx, cubic([240, 5], [241, 151], [257, 162], [233, 208], 26), 48, palette);
  plankPath(ctx, cubic([233, 149], [211, 168], [226, 184], [234, 212], 15), palette);
  for (let index = 0; index < 750; index++) {
    const x = random() * 480;
    const y = 210 + random() * 108;
    const onPath = Math.abs(x - (y > 264 ? 237 - (y - 264) * .6 : 236)) < 18;
    if (onPath && index % 4) continue;
    const color = index % 5 ? autumn[index % autumn.length] : ['#c7ac75', '#b38958', '#d1ba89'][index % 3];
    spot(ctx, x, y, 1 + index % 4, index % 3 === 1 ? 2 : 1, color);
  }
  const stream = [[481, 251], [456, 249], [438, 263], [426, 285], [402, 318], [460, 318], [481, 288]];
  polygon(ctx, stream, '#728e88');
  stroke(ctx, [[481, 254], [457, 251], [441, 266], [424, 297], [414, 317]], '#c0bba0', 3);
  for (let i = 0; i < 26; i++) spot(ctx, 431 + random() * 48, 270 + random() * 48, 4 + random() * 10, 1, '#aeb89c');
  hangingWalk(ctx, [406, 281], [476, 280], 3, palette);
  for (const [x, y] of [[169, 235], [291, 258], [190, 286], [350, 221]]) {
    stroke(ctx, [[x, y + 15], [x, y - 7], [x + 5, y - 8]], palette.bridge[2], 3);
    lantern(ctx, x + 5, y - 8, 4);
  }
  for (const [x, y, w] of [[26, 251, 81], [72, 307, 103], [358, 316, 98], [465, 226, 78]]) {
    leafCluster(ctx, x, y, w, 32, tone, random, null, 0);
  }
  return canvas;
}

function loadVisual(url, receive) {
  const image = new Image();
  image.onload = () => receive(image);
  image.src = url;
}

export function createWorld(canvas, onAssetsReady) {
  canvas.width = WORLD_WIDTH;
  canvas.height = CAMERA_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const chunks = new Map();
  const skies = {};
  const lawns = {};
  let lawnImage = null;
  let generatedLawn = null;
  let lawnWidth = WORLD_WIDTH;
  let foliage = null;
  let bark = null;

  loadVisual('assets/world/foliage.webp', image => {
    foliage = image;
    chunks.clear();
    onAssetsReady();
  });
  loadVisual('assets/world/bark.webp', image => {
    bark = image;
    chunks.clear();
    onAssetsReady();
  });
  function prepareLawn() {
    if (!lawnImage) return;
    const transition = makeCanvas(WORLD_WIDTH, CAMERA_HEIGHT);
    const layer = transition.getContext('2d');
    layer.imageSmoothingEnabled = false;
    const crop = Math.round(lawnImage.width * lawnWidth / WORLD_WIDTH);
    layer.drawImage(lawnImage, (lawnImage.width - crop) / 2, 0, crop, lawnImage.height,
      0, 0, WORLD_WIDTH, CAMERA_HEIGHT);
    const fade = layer.createLinearGradient(0, 0, 0, 58);
    fade.addColorStop(0, '#0000');
    fade.addColorStop(.55, '#0009');
    fade.addColorStop(1, '#000');
    layer.globalCompositeOperation = 'destination-in';
    layer.fillStyle = fade;
    layer.fillRect(0, 0, WORLD_WIDTH, CAMERA_HEIGHT);
    generatedLawn = transition;
  }
  loadVisual('assets/world/autumn-lawn.webp', image => {
    lawnImage = image;
    prepareLawn();
    onAssetsReady();
  });

  function buildChunk(village, index) {
    const chunk = makeCanvas(WORLD_WIDTH, CHUNK_HEIGHT);
    const layer = chunk.getContext('2d');
    layer.imageSmoothingEnabled = false;
    const palette = palettes[village];
    const top = index * CHUNK_HEIGHT;
    const bottom = top + CHUNK_HEIGHT;
    const rows = rowsBetween(top - 130, bottom + 125);
    layer.translate(0, -top);
    const areas = rows.map(row => [row, rowGeometry(village, row)]);
    areas.forEach(([row, geometry]) => drawBranches(layer, village, row, geometry, palette));
    paintTrunk(layer, village, palette, top, bottom, bark);
    if (top < 135) drawCrown(layer, village, palette, foliage);
    areas.forEach(([row, geometry]) => drawStair(layer, village, row, geometry, palette));
    areas.forEach(([row, geometry]) => drawLandings(layer, village, row, geometry, palette, foliage));

    const random = randomFrom(seedFor(village, index * 19));
    for (let i = 0; i < 46; i++) {
      const x = random() * WORLD_WIDTH;
      const y = top + random() * CHUNK_HEIGHT;
      layer.globalAlpha = .2 + random() * .55;
      spot(layer, x, y, i % 14 ? 1 : 2, 1, i % 4 ? palette.moon : '#d3824d');
    }
    layer.globalAlpha = 1;
    return chunk;
  }

  function cachedChunk(village, index) {
    const key = `${village}:${index}`;
    if (chunks.has(key)) return chunks.get(key);
    const result = buildChunk(village, index);
    if (chunks.size >= 12) chunks.delete(chunks.keys().next().value);
    chunks.set(key, result);
    return result;
  }

  function draw(village, cameraY) {
    const y = Math.round(cameraY);
    ctx.clearRect(0, 0, WORLD_WIDTH, CAMERA_HEIGHT);
    skies[village] ??= background(village);
    const parallax = Math.round(21 + Math.sin(y / 410) * 20);
    ctx.drawImage(skies[village], 0, -parallax);

    const first = Math.floor(y / CHUNK_HEIGHT);
    const last = Math.floor((y + CAMERA_HEIGHT - 1) / CHUNK_HEIGHT);
    for (let index = first; index <= last; index++) {
      ctx.drawImage(cachedChunk(village, index), 0, index * CHUNK_HEIGHT - y);
    }

    if (cameraY + CAMERA_HEIGHT > GROUND_Y) {
      const lawn = generatedLawn ?? (lawns[village] ??= fallbackLawn(village));
      ctx.drawImage(lawn, 0, GROUND_Y - y);
    }
  }

  function resize(aspect) {
    const width = Math.round(clamp(aspect * CAMERA_HEIGHT * 1.23, 306, WORLD_WIDTH));
    if (width !== lawnWidth) {
      lawnWidth = width;
      prepareLawn();
    }
  }

  return { draw, resize };
}
