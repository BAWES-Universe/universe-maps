/**
 * Manta Bell offline acceptance. Run from the directory containing bell.tmj.
 * Independent of the compiler. Models the static hull with doors open.
 * Runtime movement, audio, transient layers and networking need a client test.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createCanvas, loadImage} from '@napi-rs/canvas';

const files = new Map();
for (const row of readFileSync('runtime.sha256', 'utf8').trimEnd().split(/\r?\n/)) {
  const match = /^([a-f0-9]{64}) [ *](.+)$/.exec(row);
  assert(match, 'Invalid SHA-256 manifest entry: ' + row);
  const path = match[2].replace(/^\.\//, '');
  assert(/^[\w./-]+$/.test(path) && !path.split('/').some(p => !p || p === '..' || p === '.'), path);
  assert(!files.has(path), 'Duplicate entry: ' + path);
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
const map = JSON.parse(asset('bell.tmj'));
const prop = (o, key) => o?.properties?.find(p => p.name === key)?.value;
assert.equal(prop(map, 'script')?.replace(/^\.\//, ''), 'bell.js');
assert(asset('bell.js').length > 0, 'Empty map script');
const sounds = [...files.keys()].filter(p => p.endsWith('.wav'));
assert.equal(sounds.length, 2, 'Expected two WAV files');
for (const path of sounds) {
  const data = asset(path);
  assert(data.length > 44 && data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WAVE' && data.readUInt32LE(4) === data.length - 8, path);
}

const {width: W, height: H, tilewidth: S} = map;
assert.deepEqual([W, H, S, map.tileheight, map.orientation, map.infinite],
  [48, 32, 32, 32, 'orthogonal', false]);
const positive = n => Number.isSafeInteger(n) && n > 0;
const images = new Map(), gids = new Map();
let frames = 0, animations = 0, rgbaBytes = 0, maxEdge = 0;
for (const t of map.tilesets) {
  assert(!t.source && t.image && positive(t.firstgid) && positive(t.tilecount), 'Expected embedded atlas');
  assert.deepEqual([t.tilewidth, t.tileheight, t.tileoffset?.x ?? 0, t.tileoffset?.y ?? 0], [S, S, 0, 0]);
  const png = asset(t.image);
  assert.equal(png.toString('hex', 0, 16), '89504e470d0a1a0a0000000d49484452', t.image);
  const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  assert.deepEqual([w, h], [t.imagewidth, t.imageheight], t.image);
  const m = t.margin ?? 0, gap = t.spacing ?? 0;
  assert([m, gap].every(n => Number.isSafeInteger(n) && n >= 0));
  const capacity = n => Math.floor((n - 2 * m + gap) / (S + gap));
  assert(positive(t.columns) && t.columns === capacity(w) && t.tilecount <= capacity(h) * t.columns, t.image);
  if (!images.has(t.image)) {
    const img = await loadImage(png);
    const ctx = createCanvas(w, h).getContext('2d');
    ctx.drawImage(img, 0, 0);
    images.set(t.image, ctx.getImageData(0, 0, w, h).data);
    rgbaBytes += w * h * 4;
    maxEdge = Math.max(maxEdge, w, h);
  }
  const local = n => Number.isSafeInteger(n) && n >= 0 && n < t.tilecount;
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
    const gid = t.firstgid + id, spec = specs.get(id);
    assert(!gids.has(gid) && gid < 0x10000000, 'Overlapping or flagged GID: ' + gid);
    const x = m + (id % t.columns) * (S + gap), y = m + Math.floor(id / t.columns) * (S + gap);
    gids.set(gid, {
      blocks: prop(spec, 'collides') === true,
      frames: [gid, ...(spec?.animation ?? []).map(f => t.firstgid + f.tileid)],
      alpha: (dx, dy) => images.get(t.image)[4 * ((y + dy) * w + x + dx) + 3]
    });
  }
}
assert.deepEqual(expected, new Set(files.keys()), 'Unexpected runtime file');

const layers = new Map();
for (const l of map.layers) {
  assert(!layers.has(l.name), 'Duplicate layer: ' + l.name);
  layers.set(l.name, l);
  assert([l.x, l.y, l.offsetx, l.offsety].every(n => !n), 'Offset on ' + l.name);
  if (l.type === 'objectgroup') {
    for (const o of l.objects) if ('gid' in o) assert(gids.has(o.gid), 'Object GID: ' + o.gid);
    continue;
  }
  assert(l.type === 'tilelayer' && l.width === W && l.height === H && Array.isArray(l.data) &&
    l.data.length === W * H, 'Expected full finite tile array: ' + l.name);
  for (const [i, g] of l.data.entries()) {
    assert(g === 0 || gids.has(g), 'Invalid or flipped GID ' + g + ' at ' + l.name + '[' + i + ']');
  }
}
const hull = layers.get('hull'), start = layers.get('start'), floor = layers.get('floorLayer');
const trim = layers.get('trim');
assert(hull?.data && start?.data && floor?.type === 'objectgroup' && trim?.data);
assert(hull.visible !== false && start.visible !== false && trim.visible !== false);
assert(map.layers.indexOf(hull) < map.layers.indexOf(floor) && map.layers.indexOf(floor) < map.layers.indexOf(trim));
const wall = hull.data.map(g => !!gids.get(g)?.blocks);
const cell = (x, y) => Math.floor(y / S) * W + Math.floor(x / S);
const xy = i => [i % W, Math.floor(i / W)];
for (let i = 0; i < W * H; i++) {
  const [x, y] = xy(i);
  if (!x || x === W - 1 || !y || y === H - 1) assert(wall[i], 'Open map edge: ' + xy(i));
}
const starts = start.data.flatMap((g, i) => g ? [i] : []);
assert.equal(starts.length, 1, 'Expected one start tile');
const [spawn] = starts;
assert(!wall[spawn], 'Blocked spawn');
const adjacent = i => [i - W, i + 1, i + W, i - 1]; // sealed rim prevents wrapping
function flood(origin, skip = -1) {
  const q = [origin], dist = new Map([[origin, 0]]);
  for (const i of q) {
    for (const n of adjacent(i)) {
      if (wall[n] || dist.has(n) || n === skip) continue;
      q.push(n);
      dist.set(n, dist.get(i) + 1);
    }
  }
  return dist;
}
const fromStart = flood(spawn);
const open = wall.filter(v => !v).length;
assert.equal(fromStart.size, open, 'Unreachable floor, first tile: ' + xy(wall.findIndex((v, i) => !v && !fromStart.has(i))));

// Look through all animation frames in the foreground, including the base tile.
function checkHead({x, y, name}) {
  for (let py = y - 32; py < y - 11; py++) {
    for (let px = x - 16; px < x + 16; px++) {
      const tile = gids.get(trim.data[cell(px, py)]);
      for (const frame of tile?.frames ?? []) {
        assert.equal(gids.get(frame).alpha(px % S, py % S), 0,
          'Seat head covered by trim at ' + [px, py] + ' (' + name + ', GID ' + frame + ')');
      }
    }
  }
}
const routes = [];
for (const point of floor.objects) {
  const {name, type, x, y} = point;
  if (!['seat', 'pad', 'discovery'].includes(type)) continue;
  assert(point.point && x > 0 && y > 0 && x < W*S && y < H*S &&
    x % S === S/2 && y % S === S/2, 'Expected centered point: ' + name);
  const dest = cell(x, y);
  assert(dest !== spawn && fromStart.has(dest), 'Inaccessible destination: ' + name);
  const back = flood(dest), approach = flood(spawn, dest);
  const sides = adjacent(dest).flatMap((n, k) => approach.has(n) ? ['NESW'[k]] : []);
  assert(sides.length, 'No cardinal approach: ' + name);
  assert.equal(back.get(spawn), fromStart.get(dest), 'No matching return path: ' + name);
  if (type === 'seat') checkHead(point);
  routes.push({name, type, tile: xy(dest), sides: sides.join(''), out: fromStart.get(dest), back: back.get(spawn)});
}
const count = type => routes.filter(r => r.type === type).length;
assert(count('seat') && count('pad') && count('discovery'), 'Missing seat, pad or discovery');
console.log(JSON.stringify({
  scope: 'Offline hull, tile centers, NESW paths, trim alpha only',
  runtimeFiles: files.size, runtimeBytes: [...files.values()].reduce((sum, b) => sum + b.length, 0),
  images: images.size, rgbaBytes, maxEdge, gids: gids.size, animations, frames,
  tileLayers: map.layers.filter(l => l.type === 'tilelayer').length, spawn: xy(spawn),
  reachable: fromStart.size, blocked: W * H - open, seats: count('seat'),
  clearHeadPixels: count('seat') * 32 * 21, routes
}, null, 2));
