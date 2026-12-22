/**
 * Windward structural checks. Run from the directory containing windward.tmj.
 * Independent of the compiler. Models the static hull with doors open.
 * Runtime movement, audio, transient layers and networking need a client test.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Script } from 'node:vm';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const files = new Map();
for (const row of readFileSync('runtime.sha256', 'utf8').trimEnd().split(/\r?\n/)) {
  const match = /^([a-f0-9]{64}) [ *](.+)$/.exec(row);
  assert(match, 'Invalid SHA-256 manifest entry: ' + row);
  const path = match[2].replace(/^\.\//, '');
  assert(/^[\w./-]+$/.test(path) && !path.split('/').some((p) => !p || p === '..' || p === '.'), path);
  assert(!files.has(path), 'Duplicate entry: ' + path);
  assert.equal(realpathSync(path), resolve(path), 'Indirect runtime path: ' + path);
  const bytes = readFileSync(path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), match[1], 'Hash mismatch: ' + path);
  files.set(path, bytes);
}
const expected = new Set();
function asset(path) {
  const name = path.replace(/^\.\//, '');
  assert(files.has(name), 'Missing from runtime.sha256: ' + name);
  expected.add(name);
  return files.get(name);
}
const map = JSON.parse(asset('windward.tmj'));
const prop = (o, key) => o?.properties?.find((p) => p.name === key)?.value;
assert.equal(prop(map, 'script')?.replace(/^\.\//, ''), 'windward.js');
const script = asset('windward.js').toString('utf8');
assert(script.trim(), 'Empty map script');
new Script(script, { filename: 'windward.js' }); // Parse only, no execution.
const wam = JSON.parse(asset('windward.wam'));
assert.equal(wam.version, '2.0.0');
assert.equal(wam.mapUrl, './windward.tmj');
assert.deepEqual(wam.entities, {});
assert.deepEqual(wam.entityCollections, []);

const { width: W, height: H, tilewidth: S } = map;
assert.deepEqual([S, map.tileheight, map.orientation, map.infinite], [32, 32, 'orthogonal', false]);
const positive = (n) => Number.isSafeInteger(n) && n > 0;
assert(positive(W) && positive(H));
const images = new Map(),
  gids = new Map();
let frames = 0,
  animations = 0,
  rgbaBytes = 0,
  maxEdge = 0;
for (const t of map.tilesets) {
  assert(!t.source && t.image && positive(t.firstgid) && positive(t.tilecount), 'Expected embedded atlas');
  assert.deepEqual([t.tilewidth, t.tileheight, t.tileoffset?.x ?? 0, t.tileoffset?.y ?? 0], [S, S, 0, 0]);
  const png = asset(t.image);
  assert.equal(png.toString('hex', 0, 16), '89504e470d0a1a0a0000000d49484452', t.image);
  const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  assert.deepEqual([w, h], [t.imagewidth, t.imageheight], t.image);
  const m = t.margin ?? 0,
    gap = t.spacing ?? 0;
  assert([m, gap].every((n) => Number.isSafeInteger(n) && n >= 0));
  const capacity = (n) => Math.floor((n - 2 * m + gap) / (S + gap));
  assert(
    positive(w) &&
      positive(h) &&
      positive(t.columns) &&
      t.columns === capacity(w) &&
      t.tilecount <= capacity(h) * t.columns,
    t.image
  );
  if (!images.has(t.image)) {
    const img = await loadImage(png);
    const ctx = createCanvas(w, h).getContext('2d');
    ctx.drawImage(img, 0, 0);
    images.set(t.image, ctx.getImageData(0, 0, w, h).data);
    rgbaBytes += w * h * 4;
    maxEdge = Math.max(maxEdge, w, h);
  }
  const rgba = images.get(t.image);
  const local = (n) => Number.isSafeInteger(n) && n >= 0 && n < t.tilecount;
  const specs = new Map();
  for (const tile of t.tiles ?? []) {
    assert(local(tile.id) && !specs.has(tile.id) && !tile.image, 'Invalid tile in ' + t.image);
    specs.set(tile.id, tile);
    if (!tile.animation) continue;
    assert(tile.animation.length > 0);
    animations++;
    for (const f of tile.animation) {
      assert(local(f.tileid) && positive(f.duration), 'Bad frame in ' + t.image + '#' + tile.id);
      frames++;
    }
  }
  for (let id = 0; id < t.tilecount; id++) {
    const gid = t.firstgid + id,
      spec = specs.get(id);
    assert(!gids.has(gid) && gid < 0x10000000, 'Overlapping or flagged GID: ' + gid);
    const x = m + (id % t.columns) * (S + gap),
      y = m + Math.floor(id / t.columns) * (S + gap);
    gids.set(gid, {
      blocks: prop(spec, 'collides') === true,
      cycle: spec?.animation?.map((f) => t.firstgid + f.tileid),
      timings: spec?.animation?.map((f) => f.duration),
      pixels: () => {
        const data = Buffer.alloc(S * S * 4);
        for (let j = 0; j < S; j++) {
          const offset = 4 * ((y + j) * w + x);
          data.set(rgba.subarray(offset, offset + 4 * S), j * S * 4);
        }
        return data;
      },
      alpha: (dx, dy) => rgba[4 * ((y + dy) * w + x + dx) + 3],
    });
  }
}
assert.deepEqual(expected, new Set(files.keys()), 'Unexpected runtime file');
for (const path of readdirSync('.')) {
  if (/^deck-.*\.png$/.test(path)) assert(files.has(path), 'Unreferenced atlas: ' + path);
}

const layers = new Map();
for (const l of map.layers) {
  assert(!layers.has(l.name), 'Duplicate layer: ' + l.name);
  layers.set(l.name, l);
  assert(
    [l.x, l.y, l.offsetx, l.offsety].every((n) => !n),
    'Offset on ' + l.name
  );
  if (l.type === 'objectgroup') {
    for (const o of l.objects) if ('gid' in o) assert(gids.has(o.gid), 'Object GID: ' + o.gid);
    continue;
  }
  assert(
    l.type === 'tilelayer' && l.width === W && l.height === H && Array.isArray(l.data) && l.data.length === W * H,
    'Expected full finite tile array: ' + l.name
  );
  for (const [i, g] of l.data.entries()) {
    assert(g === 0 || gids.has(g), 'Invalid or flipped GID ' + g + ' at ' + l.name + '[' + i + ']');
  }
}
const hull = layers.get('Hull'),
  start = layers.get('start'),
  floor = layers.get('floorLayer');
const trim = layers.get('Front edges'),
  motion = layers.get('Water and flight');
assert(hull?.data && start?.data && floor?.type === 'objectgroup' && trim?.data && motion?.data);
const depth = (l) => map.layers.indexOf(l);
assert.deepEqual(
  map.layers.slice(depth(floor) + 1).map((l) => l.name),
  [trim.name]
);
assert([hull, start, trim, motion].every((l) => l.visible && l.opacity === 1));
assert.equal(new Set(map.layers.map((l) => l.id)).size, map.layers.length);
assert.equal(new Set(floor.objects.map((o) => o.id)).size, floor.objects.length);
const wall = hull.data.map((g) => !!gids.get(g)?.blocks);
const cell = (x, y) => Math.floor(y / S) * W + Math.floor(x / S);
const xy = (i) => [i % W, Math.floor(i / W)];
const inside = (a, x, y) => x >= a.x && x < a.x + a.width && y >= a.y && y < a.y + a.height;
const centers = (area) =>
  wall.flatMap((solid, i) => {
    const [x, y] = xy(i);
    return !solid && inside(area, x * S + 16, y * S + 16) ? [i] : [];
  });
for (const l of map.layers) {
  if (l.data && l !== hull)
    assert(!l.data.some((id) => gids.get(id)?.blocks), l.name + ' contains extra collision');
}
for (let i = 0; i < W * H; i++) {
  const [x, y] = xy(i);
  if (!x || x === W - 1 || !y || y === H - 1) assert(wall[i], 'Open map edge: ' + xy(i));
  assert.equal(!!hull.data[i], wall[i], 'Non-collision tile inside Hull at ' + xy(i));
}
const starts = start.data.flatMap((g, i) => (g ? [i] : []));
const quiet = floor.objects.filter((o) => prop(o, 'silent') === true);
assert(
  starts.length && starts.every((i) => !wall[i] && quiet.some((a) => centers(a).includes(i))),
  'All spawn markers must be open and silent'
);
const adjacent = (i) => [i - W, i + 1, i + W, i - 1]; // sealed rim prevents wrapping
function flood(origin, skip = -1) {
  const q = [origin],
    dist = new Map([[origin, 0]]);
  for (const i of q) {
    for (const n of adjacent(i)) {
      if (wall[n] || dist.has(n) || n === skip) continue;
      q.push(n);
      dist.set(n, dist.get(i) + 1);
    }
  }
  return dist;
}
const open = wall.filter((v) => !v).length;
const paths = starts.map((i) => flood(i));
for (const dist of paths)
  assert.equal(dist.size, open, 'Isolated tile: ' + xy(wall.findIndex((v, i) => !v && !dist.has(i))));

// Windward stores feet at player.y + 16. The sprite's upper 21 pixels are
// [feetY - 32, feetY - 11). Check exact foreground alpha, including animation.
function checkHead({ x, y, name }) {
  for (let py = y - 32; py < y - 11; py++) {
    for (let px = x - 16; px < x + 16; px++) {
      const id = trim.data[cell(px, py)];
      if (!id) continue;
      for (const g of gids.get(id).cycle ?? [id]) {
        assert.equal(gids.get(g).alpha(px % S, py % S), 0, 'Head covered at ' + [px, py] + ' for ' + name);
      }
    }
  }
}
const seats = new Map(),
  doors = [],
  approaches = [],
  senses = {};
const checkSignal = (name) => {
  const l = layers.get(name);
  assert(l?.visible === false && depth(l) < depth(floor) && l.data.some(Boolean), 'Missing cue: ' + name);
  return l;
};
for (const o of floor.objects) {
  const { name, type, x, y } = o;
  assert(x >= 0 && y >= 0 && x + o.width <= W * S && y + o.height <= H * S, 'Out of bounds: ' + name);
  if (type === 'area') {
    assert(centers(o).length, 'Empty area: ' + name);
    continue;
  }
  const dest = cell(x, y);
  assert(o.point && x < W * S && y < H * S && paths[0].has(dest), 'Inaccessible marker: ' + name);
  if (type === 'door') {
    const l = checkSignal(name);
    const span = prop(o, 'span'),
      left = x - span / 2;
    assert(
      o.properties[0]?.name === 'span' && positive(span) && !(span % S) && !(left % S) && y % S === 16,
      'Door span: ' + name
    );
    for (let px = left + 16; px < left + span; px += S) {
      const i = cell(px, y);
      assert(
        l.data[i] && [i - W, i, i + W].every((j) => paths[0].has(j)),
        'Blocked door: ' + name + ' at ' + xy(i)
      );
    }
    assert(wall[cell(left - 16, y)] && wall[cell(left + span + 16, y)], 'Missing door frame: ' + name);
    doors.push({ name, width: span / S });
  }
  if (type === 'discovery') checkSignal(name);
  if (type !== 'seat') continue;
  assert(x % S === 16 && y % S === 16 && !seats.has(dest), 'Misaligned or duplicate seat: ' + name);
  const direction = prop(o, 'facing');
  assert(['up', 'down', 'left', 'right'].includes(direction), 'Missing or invalid facing: ' + name);
  const step = { up: W, down: -W, left: 1, right: -1 }[direction];
  const approach = dest + step;
  assert(paths[0].has(approach), 'Blocked alignment step: ' + name);
  seats.set(dest, o);
  approaches.push(approach);
  senses[direction] = (senses[direction] ?? 0) + 1;
  const out = flood(approach, dest),
    back = flood(dest);
  for (const [n, spawn] of starts.entries()) {
    assert(out.has(spawn), 'Approach needs crossing occupied seat: ' + name);
    assert.equal(back.get(spawn), paths[n].get(dest), 'Return path: ' + name);
  }
  checkHead(o);
}
assert(
  seats.size && doors.length && approaches.every((i) => !seats.has(i)),
  'Missing furniture or occupied approach'
);
assert(floor.objects.some((o) => o.type === 'discovery'));
checkSignal('Linked');
const stageMarks = [
  ['Demo', 48],
  ['Questions', 51],
  ['Break', 55],
];
for (const [name, x] of stageMarks) {
  checkSignal(name);
  assert(paths[0].has(cell(x * S + 16, 400)), 'Blocked presentation mark: ' + name);
}
const linked = [...seats.values()].filter((o) => o.name.startsWith('studio-25-31-'));
assert(
  linked.length === 2 && Math.hypot(linked[0].x - linked[1].x, linked[0].y - linked[1].y) === S,
  'The two pair desks must be adjacent'
);

// Validate the fresh-room overlay independently of the map compiler.
const ids = new Set(),
  rooms = new Set(),
  media = [],
  audience = [],
  speakers = new Set();
function reserve(id) {
  assert(typeof id === 'string' && id.trim() && !ids.has(id), 'Missing or duplicate WAM ID: ' + id);
  ids.add(id);
}
let searchable = 0;
for (const a of wam.areas) {
  reserve(a.id);
  assert(
    a.name &&
      a.width > 0 &&
      a.height > 0 &&
      a.x >= 0 &&
      a.y >= 0 &&
      a.x + a.width <= W * S &&
      a.y + a.height <= H * S &&
      centers(a).length,
    'Invalid area: ' + a.name
  );
  for (const p of a.properties) {
    reserve(p.id);
    if (p.type === 'areaDescriptionProperties' && p.searchable) searchable++;
    if (p.type === 'speakerMegaphone') speakers.add(a.id);
    if (p.type === 'listenerMegaphone') audience.push(p.speakerZoneName);
    if (p.type === 'livekitRoomProperty') {
      assert(p.roomName && !rooms.has(p.roomName), 'Duplicate meeting: ' + a.name);
      rooms.add(p.roomName);
      assert(
        a.properties.some((v) => v.type === 'lockableAreaPropertyData'),
        a.name
      );
    }
    if (['speakerMegaphone', 'listenerMegaphone', 'livekitRoomProperty'].includes(p.type)) {
      for (const b of media)
        assert(
          a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y,
          'Touching media areas: ' + a.name + ' / ' + b.name
        );
      media.push(a);
    }
  }
}
assert(rooms.size && audience.length && audience.every((id) => speakers.has(id)), 'Broken broadcast references');
assert.equal(wam.metadata.areasSearchable, searchable);
for (const [name, x] of stageMarks) {
  assert(
    media.some((a) => speakers.has(a.id) && inside(a, x * S + 16, 400)),
    'Mark outside WAM stage: ' + name
  );
}
for (const seat of seats.values()) {
  const kind = seat.name.startsWith('meeting-')
    ? 'livekitRoomProperty'
    : seat.name.startsWith('audience-')
    ? 'listenerMegaphone'
    : undefined;
  if (!kind) continue;
  for (const y of [seat.y, seat.y - 16])
    assert(
      media.some((a) => inside(a, seat.x, y) && a.properties.some((p) => p.type === kind)),
      'Seat outside designated audio zone: ' + seat.name
    );
}

// Evaluate actual visible RGB changes over the static scene, accounting for
// translucent motion and foreground. No score for hidden RGB under zero alpha.
const groups = new Map(),
  placed = new Set();
const draw = createCanvas(S, S).getContext('2d');
const imageData = draw.createImageData(S, S),
  scratch = createCanvas(S, S).getContext('2d');
function composite(i, frame) {
  draw.clearRect(0, 0, S, S);
  for (const layer of map.layers) {
    const id = layer.data?.[i];
    if (!layer.visible || !id) continue;
    const g = gids.get(id);
    assert(!g.cycle || layer === motion, 'Unexpected animation in ' + layer.name);
    imageData.data.set(g.cycle ? gids.get(g.cycle[frame]).pixels() : g.pixels());
    scratch.putImageData(imageData, 0, 0);
    draw.globalAlpha = layer.opacity;
    draw.drawImage(scratch.canvas, 0, 0);
  }
  const pixels = draw.getImageData(0, 0, S, S).data;
  for (let j = 3; j < pixels.length; j += 4) {
    if (!pixels[j]) pixels.fill(0, j - 3, j);
  }
  return pixels;
}
for (const [i, id] of motion.data.entries()) {
  if (!id) continue;
  const { cycle, timings } = gids.get(id);
  if (!cycle) continue;
  assert(cycle.length > 1 && !cycle.some((g) => gids.get(g).blocks), 'Invalid animation: ' + id);
  placed.add(id);
  const key = timings.join(',');
  if (!groups.has(key))
    groups.set(key, {
      timings,
      ids: new Set(),
      cells: [],
      minDistinct: cycle.length,
      scenes: cycle.map(() => createHash('sha256')),
      changes: cycle.map(() => 0),
    });
  const group = groups.get(key);
  group.ids.add(id);
  group.cells.push(i);
  const sequence = cycle.map((_, k) => composite(i, k));
  const distinct = new Set(sequence.map((p) => createHash('sha256').update(p).digest('hex'))).size;
  assert(distinct > 1, 'Static animation at ' + xy(i));
  group.minDistinct = Math.min(group.minDistinct, distinct);
  for (const [k, frame] of sequence.entries()) {
    group.scenes[k].update(frame);
    const before = sequence[(k + cycle.length - 1) % cycle.length];
    for (let p = 0; p < frame.length; p += 4) {
      if (
        frame[p] !== before[p] ||
        frame[p + 1] !== before[p + 1] ||
        frame[p + 2] !== before[p + 2] ||
        frame[p + 3] !== before[p + 3]
      )
        group.changes[k]++;
    }
  }
}
assert(animations && placed.size === animations, 'Unused or absent animations');
const effects = [...groups.values()].map(({ timings, ids, cells, minDistinct, scenes, changes }) => {
  const distinct = new Set(scenes.map((h) => h.digest('hex'))).size;
  const x = cells.map((i) => i % W),
    y = cells.map((i) => Math.floor(i / W));
  return {
    bounds: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)],
    definitions: ids.size,
    placements: cells.length,
    frames: timings.length,
    loopMs: timings.reduce((a, b) => a + b, 0),
    minDistinctPerTile: minDistinct,
    distinctGroupFrames: distinct,
    changedPixels: [Math.min(...changes), Math.max(...changes)],
  };
});
// The basin is the largest set of individually drawn animation sequences.
// Smaller lights have a symmetric breathing curve and may repeat poses.
const basin = effects.reduce((a, b) => (a.definitions > b.definitions ? a : b));
assert(
  basin.definitions > 1 && basin.distinctGroupFrames === basin.frames && basin.changedPixels[0] > 0,
  'Fountain must vary on every frame, including the loop seam'
);

console.log(
  JSON.stringify(
    {
      scope:
        'Offline TMJ, declared assets and WAM. Static grid with unlocked doors. No live AV or device checks.',
      runtimeFiles: files.size,
      runtimeBytes: [...files.values()].reduce((s, b) => s + b.length, 0),
      images: images.size,
      rgbaBytes,
      maxEdge,
      gids: gids.size,
      animations,
      frames,
      effects,
      grid: [W, H],
      tileLayers: map.layers.filter((l) => l.type === 'tilelayer').length,
      starts: starts.map(xy),
      reachable: open,
      blocked: W * H - open,
      quiet: quiet.map((o) => o.name),
      doors,
      seats: seats.size,
      facings: senses,
      clearHeadPixels: seats.size * 32 * 21,
      approachReturnPairs: seats.size * starts.length,
      wam: {
        areas: wam.areas.length,
        uniqueIDs: ids.size,
        searchable,
        meetings: rooms.size,
        speakers: speakers.size,
        listeners: audience.length,
      },
    },
    null,
    2
  )
);
