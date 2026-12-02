export const WORLD_WIDTH = 480;
export const CAMERA_HEIGHT = 360;
const HOMES_ON_BRANCH = 2;
const BRANCHES_PER_FLOOR = 4;
const HOMES_PER_FLOOR = HOMES_ON_BRANCH * BRANCHES_PER_FLOOR;
const FLOOR_SPAN = 419;
const BRANCH_HEIGHTS = [91, 161, 235, 307];
const TRUNK_TOP = 91;
const CROWN_JOIN_Y = 141;
const CHUNK_HEIGHT = 242;
const HOUSE_ABOVE = 78;
const HOUSE_BELOW = 30;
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

export function createLayout(homeCount) {
  const floors = Math.ceil(homeCount / HOMES_PER_FLOOR);
  return { homeCount, floors, terraces: Math.ceil(homeCount / HOMES_ON_BRANCH), groundY: floors * FLOOR_SPAN };
}

function trunkAt(village, layout, y) {
  const phase = village === 'prayer' ? 1.57 : .5;
  const distanceToLawn = layout.groundY - y;
  const spread = clamp((y - CROWN_JOIN_Y) / 240, 0, 1);
  const atLawn = clamp(distanceToLawn / 350, 0, 1);
  const sway = Math.sin(y / 142 + phase) * 28 + Math.sin(y / 323 + phase * .84) * 14
    + Math.sin(y / 61) * 7;
  const x = 240 + atLawn * lerp(village === 'prayer' ? -5 : 4, sway, spread);
  const base = clamp(1 - distanceToLawn / 540, 0, 1);
  const crown = clamp((y - TRUNK_TOP) / 105, 0, 1);
  const width = lerp(16, 36, crown) + 8 * clamp(y / Math.max(layout.groundY, FLOOR_SPAN), 0, 1) + 16 * base
    + Math.sin(y / 45 + phase) * 4 + Math.sin(y / 18 + phase) * 2;
  return { x, width };
}

function terraceAt(village, layout, index) {
  const floor = Math.floor(index / BRANCHES_PER_FLOOR);
  const tier = index % BRANCHES_PER_FLOOR;
  const random = randomFrom(seedFor(village, index * 29 + 7));
  const swap = (floor + (village === 'prayer' ? 1 : 0)) % 3 === 2;
  const side = (tier % 2 ? 1 : -1) * (swap ? -1 : 1);
  const y = Math.round(floor * FLOOR_SPAN + BRANCH_HEIGHTS[tier] + (random() - .5) * 8);
  const reach = 24 * (random() - .5) + (tier === 2 ? -side * 12 : 0);
  const middle = Math.round(240 + side * 119 + reach);
  const spread = 33 + Math.floor(random() * 4);
  const stagger = Math.floor(random() * 5) - 2;
  const homes = [
    { x: middle - spread, y: y - stagger, position: index * HOMES_ON_BRANCH },
    { x: middle + spread, y: y + stagger, position: index * HOMES_ON_BRANCH + 1 },
  ];
  return {
    y, side, middle, homes,
    landing: [trunkAt(village, layout, y + 11).x + side * 18, y + 11],
  };
}

export function cameraForFloor(layout, floorIndex) {
  return clamp(floorIndex, 0, layout.floors) * FLOOR_SPAN;
}

export function cameraForHome(layout, position) {
  return cameraForFloor(layout, Math.floor(position / HOMES_PER_FLOOR));
}

export function floorAt(layout, cameraY) {
  if (cameraY >= layout.groundY - 47) return layout.floors;
  return clamp(Math.round(cameraY / FLOOR_SPAN), 0, layout.floors - 1);
}

export function floorForHome(layout, position) {
  return layout.floors - Math.floor(position / HOMES_PER_FLOOR);
}

function terracesBetween(layout, from, to) {
  const first = Math.max(0, Math.floor(from / FLOOR_SPAN) * BRANCHES_PER_FLOOR);
  const last = Math.min(layout.terraces - 1, (Math.floor(to / FLOOR_SPAN) + 1) * BRANCHES_PER_FLOOR - 1);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index);
}

export function visiblePlaces(village, layout, cameraY) {
  const result = [];
  for (const index of terracesBetween(layout, cameraY - HOUSE_BELOW, cameraY + CAMERA_HEIGHT + HOUSE_ABOVE)) {
    terraceAt(village, layout, index).homes.forEach(point => {
      if (point.position < layout.homeCount && point.y + HOUSE_BELOW > cameraY && point.y - HOUSE_ABOVE < cameraY + CAMERA_HEIGHT) {
        result.push(point);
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

function maskSpans(image, horizontal) {
  const canvas = makeCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const count = horizontal ? image.height : image.width;
  const length = horizontal ? image.width : image.height;
  return Array.from({ length: count }, (_, index) => {
    let left = length;
    let right = -1;
    for (let offset = 0; offset < length; offset++) {
      const pixel = horizontal ? index * image.width + offset : offset * image.width + index;
      if (data[pixel * 4 + 3] < 85) continue;
      left = Math.min(left, offset);
      right = offset;
    }
    return right >= left ? [left, right + 1] : null;
  });
}

function paintTrunk(ctx, village, layout, palette, from, to, texture) {
  const start = Math.max(TRUNK_TOP, from);
  if (to <= start) return;
  const samples = [];
  for (let y = Math.max(TRUNK_TOP, start - 8); y <= to + 8; y += 4) {
    samples.push({ y, ...trunkAt(village, layout, y) });
  }
  const side = sideSign => samples.map(({ x, y, width }) => [x + width * sideSign, y]);
  const volume = ctx.createLinearGradient(142, 0, 338, 0);
  volume.addColorStop(0, palette.bark[1]);
  volume.addColorStop(.43, palette.bark[3]);
  volume.addColorStop(1, palette.bark[0]);
  polygon(ctx, side(-1).concat(side(1).reverse()), volume);

  if (texture) {
    const { image, rows } = texture;
    const limit = image.height - 1;
    for (let y = start; y < to; y++) {
      const offset = (y - TRUNK_TOP) % (limit * 2);
      const sourceY = offset <= limit ? offset : limit * 2 - offset;
      const span = rows[sourceY];
      if (!span) continue;
      const [left, right] = span;
      const { x, width } = trunkAt(village, layout, y);
      ctx.drawImage(image, Math.max(0, left - 1), sourceY, Math.min(image.width, right + 1) - Math.max(0, left - 1), 1,
        Math.round(x - width - 1), y, Math.round(width * 2 + 2), 1);
    }
    return;
  }

  for (let y = Math.max(TRUNK_TOP, Math.floor((from - 40) / 13) * 13); y < to; y += 13) {
    const random = randomFrom(seedFor(village, y));
    for (let grain = 0; grain < 5; grain++) {
      const band = (random() - .5) * 1.7;
      const length = 9 + random() * 34;
      const path = Array.from({ length: 5 }, (_, index) => {
        const at = y + length * index / 4;
        const { x, width } = trunkAt(village, layout, at);
        return [x + width * band + Math.sin(at / 15 + grain) * 2, at];
      });
      stroke(ctx, path, palette.bark[2 + grain % 3], 1 + grain % 2);
    }
  }
}

function paintBough(ctx, curve, side, thickness, palette, texture) {
  if (!texture) {
    limb(ctx, curve, thickness * .32, palette);
    return;
  }
  const { image, columns, firstY, lastY } = texture;
  const start = curve[0];
  const end = curve.at(-1);
  const extent = Math.abs(end[0] - start[0]);
  const scale = thickness / image.height;
  ctx.save();
  ctx.translate(start[0], 0);
  ctx.scale(side, 1);
  let segment = 1;
  for (let x = 0; x < Math.ceil(extent); x++) {
    const relative = x / extent;
    const sourceX = Math.min(image.width - 1, Math.round(relative * (image.width - 1)));
    const span = columns[sourceX];
    if (!span) continue;
    while (segment < curve.length - 1 && Math.abs(curve[segment][0] - start[0]) < x) {
      segment++;
    }
    const low = Math.abs(curve[segment - 1][0] - start[0]);
    const high = Math.abs(curve[segment][0] - start[0]);
    const at = clamp((x - low) / Math.max(.01, high - low), 0, 1);
    const rowCenter = (span[0] + span[1]) / 2;
    const bend = (rowCenter - lerp(firstY, lastY, relative)) * scale * .35;
    const y = lerp(curve[segment - 1][1], curve[segment][1], at) + bend;
    ctx.drawImage(image, sourceX, 0, 1, image.height,
      x, Math.round(y - rowCenter * scale), 1, Math.round(thickness));
  }
  ctx.restore();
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
  polygon(ctx, [[x - 31, y], [x - 25, y - 7], [x + 24, y - 7], [x + 31, y + 2],
    [x + 24, y + 11], [x + 6, y + 16], [x - 12, y + 14], [x - 26, y + 8]], boards[0]);
  polygon(ctx, [[x - 29, y], [x - 24, y - 5], [x + 23, y - 5], [x + 29, y + 1],
    [x + 23, y + 5], [x - 23, y + 5]], boards[2]);
  for (let i = -24; i < 25; i += 6) {
    stroke(ctx, [[x + i + 2, y - 4], [x + i, y + 4]], boards[1]);
    spot(ctx, x + i + 2, y + (i % 2) - 1, 3, 1, boards[3]);
  }
  for (let i = 0; i < 26; i++) {
    const dx = (random() - .5) * 55;
    const dy = random() * 5;
    if (Math.abs(dx) < 17 && random() > .44) continue;
    const green = palette.leaf[2 + i % 3];
    spot(ctx, x + dx, y + dy + 4, 3 + i % 4, 2, green);
    if (i % 4 === 0) {
      spot(ctx, x + dx + 1, y + dy + 2, 2, 1, i % 3 ? '#ca8d62' : '#ddbe7b');
      stroke(ctx, [[x + dx, y + dy + 5], [x + dx + side * 2, y + dy + 10 + i % 5]], green);
    }
  }
  for (const post of [-25, 25]) {
    spot(ctx, x + post, y - 11, 2, 12, boards[1]);
    spot(ctx, x + post, y - 11, 2, 1, boards[4]);
  }
}

function stairTreads(ctx, curve, palette, tread) {
  const boards = palette.bridge;
  const rail = curve.map(([x, y]) => [x + 12, y - 13]);
  stroke(ctx, curve.map(([x, y]) => [x + 3, y + 4]), boards[0], 20);
  for (const [index, [x, y]] of curve.entries()) {
    if (tread) {
      ctx.drawImage(tread, Math.round(x) - 13, Math.round(y) - 4);
    } else {
      spot(ctx, x - 12, y, 24, 7, boards[1]);
      spot(ctx, x - 11, y - 1, 22, 2, boards[3]);
    }
    if (index % 3 === 0) {
      const pole = [[x + 12, y + 6], [x + 12, y - 14]];
      stroke(ctx, pole, boards[0], 3);
      stroke(ctx, pole, boards[2]);
      spot(ctx, x + 11, y - 14, 3, 2, boards[3]);
    }
  }
  stroke(ctx, rail, boards[0], 3);
  stroke(ctx, rail, boards[3]);
}

function drawStair(ctx, village, layout, index, terrace, next, palette, tread) {
  const start = terrace.landing;
  const end = next?.landing ?? [trunkAt(village, layout, layout.groundY).x - 3, layout.groundY + 25];
  const distance = end[1] - start[1];
  const bend = distance > 106 ? 28 : 17;
  const restY = Math.round(start[1] + distance * .59);
  const restX = trunkAt(village, layout, restY).x + terrace.side * bend;
  const turn = [restX, restY];
  const first = cubic(start, [start[0] - terrace.side * 13, start[1] + 12],
    [restX + terrace.side * 12, restY - 12], turn, Math.max(3, Math.round(distance * .59 / 5)));
  const second = cubic(turn, [restX - terrace.side * 14, restY + 11],
    [end[0] + terrace.side * 10, end[1] - 14], end, Math.max(3, Math.round(distance * .41 / 5)));
  const boards = palette.bridge;
  stairTreads(ctx, first.concat(second.slice(1)), palette, tread);
  polygon(ctx, [[restX - 19, restY + 4], [restX - 15, restY - 3], [restX + 17, restY - 3],
    [restX + 20, restY + 4], [restX + 15, restY + 8], [restX - 17, restY + 8]], boards[1]);
  spot(ctx, restX - 15, restY - 2, 32, 1, boards[3]);
  spot(ctx, restX - 17, restY + 4, 32, 2, boards[2]);
  if (index % 2 === 0 || distance > 106) lantern(ctx, restX + 17, restY - 4, 10);
}

function hangingWalk(ctx, from, to, sag, palette, board) {
  const planks = [];
  const lowerRail = [];
  const upperRail = [];
  const count = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 6));
  for (let index = 0; index <= count; index++) {
    const t = index / count;
    const x = lerp(from[0], to[0], t);
    const dip = Math.sin(t * Math.PI);
    const y = lerp(from[1], to[1], t) + dip * sag;
    planks.push([x, y]);
    lowerRail.push([x, y - 6 - dip]);
    upperRail.push([x + 1, y - 12 - dip]);
  }
  stroke(ctx, planks, palette.bridge[0], 6);
  stroke(ctx, upperRail, palette.bridge[0], 2);
  stroke(ctx, upperRail, palette.bridge[2]);
  for (const [index, [x, y]] of planks.entries()) {
    if (board) {
      ctx.drawImage(board, Math.round(x) - 4, Math.round(y) - 3, 9, 8);
    } else {
      spot(ctx, x - 2, y, 5, 4, palette.bridge[2]);
      spot(ctx, x - 2, y, 4, 1, palette.bridge[3]);
    }
    if (index % 2 === 0) stroke(ctx, [[x, y - 10], [x + 1, y + 3]], palette.bridge[1]);
    if (index % 5 === 0 || index === planks.length - 1) {
      spot(ctx, x - 1, y - 14, 3, 16, palette.bridge[0]);
      spot(ctx, x, y - 13, 1, 14, palette.bridge[3]);
      spot(ctx, x - 2, y - 13, 5, 1, palette.bridge[2]);
    }
  }
  stroke(ctx, lowerRail, palette.bridge[0], 2);
  stroke(ctx, lowerRail, palette.bridge[2]);
}

function drawTerraceBough(ctx, village, layout, index, terrace, palette, bough) {
  const { y, side, homes } = terrace;
  const outer = homes[side > 0 ? 1 : 0].x;
  const joinY = y + 47 + Math.round(Math.sin(index * .63) * 15);
  const join = trunkAt(village, layout, joinY);
  const baseX = join.x - side * 8;
  const tipX = outer + side * 25;
  const extent = Math.abs(tipX - baseX);
  const main = cubic([baseX, joinY], [baseX + side * extent * .27, y + 55],
    [baseX + side * extent * .71, y + 7], [tipX, y + 4], 30);
  paintBough(ctx, main, side, 76 + index % 4 * 5, palette, bough);

  const offshootX = outer - side * 25;
  const fork = cubic([offshootX, y + 14], [offshootX + side * 26, y + 1],
    [offshootX + side * 37, y - 17], [outer + side * 24, y - 29], 16);
  paintBough(ctx, fork, side, 30 + index % 4 * 2, palette, bough);
}

function drawTerrace(ctx, village, index, terrace, palette, foliage, board) {
  const { y, side, middle, homes, landing } = terrace;
  const random = randomFrom(seedFor(village, index * 23 + 91));
  const left = homes[0];
  const right = homes[1];
  const inner = side === -1 ? right : left;
  hangingWalk(ctx, [inner.x - side * 24, inner.y + 2], landing, 7 + index % 6, palette, board);
  hangingWalk(ctx, [left.x + 19, left.y + 2], [right.x - 19, right.y + 2], 4 + index % 3, palette, board);

  const outer = side === -1 ? left : right;
  leafCluster(ctx, outer.x + side * 32, y - 24, 88 + random() * 37, 35 + random() * 16,
    palette, random, foliage, index * 5 + 1);
  leafCluster(ctx, middle + side * 12, y + 26, 78 + random() * 30, 24 + random() * 15,
    palette, random, foliage, index + 4);
  homes.forEach(({ x, y }, place) => {
    deck(ctx, x, y, side, palette, random);
    if ((index + place) % 3 !== 1) lantern(ctx, x + side * (17 + place * 7), y + 8, 9 + index % 10);
  });
  lantern(ctx, middle, y + 12, 13 + index % 8, '#efaa57');
}

function drawCrown(ctx, village, layout, palette, crown, foliage) {
  const axis = trunkAt(village, layout, CROWN_JOIN_Y).x;
  const random = randomFrom(seedFor(village, 82));
  if (crown) {
    const width = 436;
    const x = Math.round(axis - crown.anchor * width);
    ctx.drawImage(crown.image, x, 4, width, CROWN_JOIN_Y - 3);
    const cords = [-177, -125, -70, 56, 120, 171];
    cords.forEach((offset, index) => {
      const cordX = Math.round(axis + offset);
      const column = Math.round((cordX - x) * crown.image.width / width);
      const matte = crown.columns[column];
      if (!matte) return;
      const crownBottom = 4 + matte[1] * (CROWN_JOIN_Y - 3) / crown.image.height;
      lantern(ctx, cordX, Math.round(crownBottom - 5), 12 + index % 3 * 5);
    });
  } else {
    for (const [index, [x, y]] of [[31,60],[105,38],[160,22],[227,29],[286,24],[367,43],[445,54]].entries()) {
      limb(ctx, cubic([axis, CROWN_JOIN_Y], [axis, 86], [x, y + 19], [x, y], 18), 13, palette);
      leafCluster(ctx, x, y, 91 + random() * 43, 44 + random() * 14, palette, random, foliage, index);
    }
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
    [404, 198], [480, 199], [480, CAMERA_HEIGHT], [0, CAMERA_HEIGHT]];
  polygon(ctx, meadow, palette.ground);
  polygon(ctx, meadow.map(([x, y]) => [x, y < CAMERA_HEIGHT ? y + 20 + Math.sin(x / 47) * 8 : y]), '#535f42');
  const path = [[188, 318], [199, 292], [235, 263], [242, 241], [239, 226], [233, 208], [218, 196]];
  stroke(ctx, path, '#927553', 34);
  stroke(ctx, path, '#ab8557', 20);
  for (const [side, turnout] of [[-1, 92], [1, 389]]) {
    const root = cubic([240, 17], [240 + side * 31, 150], [turnout, 177], [turnout + side * 45, 236], 33);
    limb(ctx, root, 52, palette);
    limb(ctx, cubic([245, 88], [241 + side * 35, 168], [236 + side * 87, 196], [236 + side * 101, 244], 27), 26, palette);
  }
  limb(ctx, cubic([240, 5], [241, 151], [257, 162], [233, 208], 26), 48, palette);
  stairTreads(ctx, cubic([233, 149], [211, 168], [226, 184], [234, 212], 13), palette);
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

function prepareCrown(source) {
  const rows = maskSpans(source, true);
  const foot = rows.slice(-16).filter(Boolean);
  const median = foot.map(([left, right]) => (left + right) / 2).sort((a, b) => a - b);
  const anchor = median.length ? median[Math.floor(median.length / 2)] / source.width : .5;

  const image = makeCanvas(source.width, source.height);
  const ctx = image.getContext('2d');
  ctx.drawImage(source, 0, 0);
  const fadeStart = image.height - Math.ceil(image.height * .15);
  const fade = ctx.createLinearGradient(0, fadeStart, 0, image.height);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, '#0000');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, image.width, image.height);
  return { image, anchor, columns: maskSpans(source, false) };
}

function prepareBranch(image) {
  const columns = maskSpans(image, false);
  const visible = columns.filter(Boolean);
  const middle = ([top, bottom]) => (top + bottom) / 2;
  return { image, columns, firstY: middle(visible[0]), lastY: middle(visible.at(-1)) };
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
  const parts = {};

  loadVisual('assets/world/foliage.webp', image => {
    foliage = image;
    chunks.clear();
    onAssetsReady();
  });
  const artParts = {
    trunk: ['trunk.webp', image => ({ image, rows: maskSpans(image, true) })],
    branch: ['branch.webp', prepareBranch],
    crown: ['crown.webp', prepareCrown],
    tread: ['stair-tread.png', image => image],
    board: ['bridge-board.png', image => image],
  };
  for (const [part, [file, prepare]] of Object.entries(artParts)) {
    loadVisual(`assets/tree/${file}`, image => {
      parts[part] = prepare(image);
      chunks.clear();
      onAssetsReady();
    });
  }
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

  function buildChunk(village, layout, index) {
    const chunk = makeCanvas(WORLD_WIDTH, CHUNK_HEIGHT);
    const layer = chunk.getContext('2d');
    layer.imageSmoothingEnabled = false;
    const palette = palettes[village];
    const top = index * CHUNK_HEIGHT;
    const bottom = top + CHUNK_HEIGHT;
    const candidates = terracesBetween(layout, top - 235, bottom + 135);
    layer.translate(0, -top);
    const areas = candidates.map(number => [number, terraceAt(village, layout, number)]);
    const nearby = areas.filter(([, terrace]) => terrace.y >= top - 121 && terrace.y <= bottom + 77);
    nearby.forEach(([number, terrace]) => drawTerraceBough(layer, village, layout, number, terrace, palette, parts.branch));
    paintTrunk(layer, village, layout, palette, top, bottom, parts.trunk);
    if (top === 0 && layout.homeCount > 0) drawCrown(layer, village, layout, palette, parts.crown, foliage);
    areas.forEach(([number, terrace], offset) => {
      const next = areas[offset + 1]?.[1];
      if (!next && number !== layout.terraces - 1) return;
      if (terrace.y <= bottom + 26 && (next?.y ?? layout.groundY + 29) >= top - 24) {
        drawStair(layer, village, layout, number, terrace, next, palette, parts.tread);
      }
    });
    nearby.forEach(([number, terrace]) => drawTerrace(layer, village, number, terrace, palette, foliage, parts.board));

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

  function cachedChunk(village, layout, index) {
    const key = `${village}:${layout.homeCount}:${index}`;
    if (chunks.has(key)) return chunks.get(key);
    const result = buildChunk(village, layout, index);
    if (chunks.size >= 12) chunks.delete(chunks.keys().next().value);
    chunks.set(key, result);
    return result;
  }

  function draw(village, layout, cameraY) {
    const y = Math.round(cameraY);
    ctx.clearRect(0, 0, WORLD_WIDTH, CAMERA_HEIGHT);
    skies[village] ??= background(village);
    const parallax = Math.round(21 + Math.sin(y / 410) * 20);
    ctx.drawImage(skies[village], 0, -parallax);

    const first = Math.floor(y / CHUNK_HEIGHT);
    const last = Math.floor((y + CAMERA_HEIGHT - 1) / CHUNK_HEIGHT);
    for (let index = first; index <= last; index++) {
      ctx.drawImage(cachedChunk(village, layout, index), 0, index * CHUNK_HEIGHT - y);
    }

    if (cameraY + CAMERA_HEIGHT > layout.groundY) {
      const lawn = generatedLawn ?? (lawns[village] ??= fallbackLawn(village));
      ctx.drawImage(lawn, 0, layout.groundY - y);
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
