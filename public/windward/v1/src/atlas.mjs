// Pack exact nonempty 32px squares. Local animation frame IDs may not cross
// a texture boundary. Keep all metadata in the map to avoid external TSX.
import { createHash } from 'node:crypto';
import { writeFileSync, readFileSync } from 'node:fs';
import { sheet } from './draw.mjs';
import { writeWam } from './wam.mjs';
export const W = 104,
  H = 84,
  T = 32,
  layers = [],
  objects = [],
  zones = [],
  art = () => sheet(W * T, H * T);
const rights = 'Windward • BAWES Universe • artwork and sources documented in README.md';
export const prop = (name, value, type = 'string') => ({ name, type, value });
export const grid = (fn) => Array.from({ length: W * H }, (_, i) => fn(i % W, Math.floor(i / W)));
export const tile = (x, y) => x + y * W;
export const mask = grid(() => 0),
  loop = grid(() => 0);
export function area(kind, name, x, y, w, h) {
  zones.push({ kind, name, x: x * T, y: y * T, w: w * T, h: h * T });
}
export function object(type, name, x, y, properties = [], w = 0, h = 0) {
  objects.push({
    id: objects.length + 1,
    type,
    class: type,
    name,
    x,
    y,
    ...(!w ? { point: true } : {}),
    width: w,
    height: h,
    rotation: 0,
    visible: true,
    properties,
  });
}
export function quiet(name, x, y, w, h) {
  object('area', name, x * T, y * T, [prop('silent', true, 'bool')], w * T, h * T);
}
const files = ['windward.js', 'windward.tmj', 'windward.wam'],
  seen = new Map(),
  sets = [];
let atlas, defs, count;
function newPage() {
  atlas = sheet(1024, 1024);
  defs = [];
  count = 0;
}
function flush() {
  const name = 'deck-' + (sets.length + 1),
    image = name + '.png',
    height = T * Math.ceil(count / 32);
  const used = sheet(1024, height);
  used.drawImage(atlas.canvas, 0, 0);
  writeFileSync(image, used.canvas.toBuffer('image/png'));
  files.push(image);
  sets.push({
    name,
    image,
    imagewidth: 1024,
    imageheight: height,
    firstgid: 1 + 1024 * sets.length,
    tiles: defs,
    columns: 32,
    tilecount: 32 * (height / T),
    margin: 0,
    spacing: 0,
    tilewidth: T,
    tileheight: T,
    properties: [prop('tilesetCopyright', rights)],
  });
  newPage();
}
newPage();
function put(c, x, y) {
  if (count >= 1024) flush();
  atlas.drawImage(c.canvas, x, y, T, T, (count % 32) * T, Math.floor(count / 32) * T, T, T);
  return 1 + sets.length * 1024 + count++;
}
const empty = sheet(32, 32),
  collision = put(empty, 0, 0),
  spawn = put(empty, 0, 0);
defs.push({ id: 0, properties: [prop('collides', true, 'bool')] });
const one = sheet(32, 32),
  scratch = one.createImageData(32, 32);
function flat(buffer, x, y) {
  const d = scratch.data;
  for (let j = 0; j < 32; j++) {
    const a = ((y + j) * W * T + x) * 4;
    d.set(buffer.subarray(a, a + 128), j * 128);
  }
  let i = 3;
  while (i < d.length && !d[i]) i += 4;
  if (i >= d.length) return 0;
  const key = createHash('sha256').update(d).digest('hex');
  if (!seen.has(key)) {
    one.putImageData(scratch, 0, 0);
    seen.set(key, put(one, 0, 0));
  }
  return seen.get(key);
}
export function animate(frames, duration) {
  const w = frames[0].width / T,
    h = frames[0].height / T,
    ids = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // The stone rim and other stationary patches need no animation timers.
      const pixels = frames.map((f) => Buffer.from(f.getContext('2d').getImageData(x * T, y * T, T, T).data));
      if (pixels.every((b) => b.equals(pixels[0]))) {
        ids.push(put(frames[0].getContext('2d'), x * T, y * T));
        continue;
      }
      if (count + frames.length > 1024) flush();
      const id = count,
        base = 1 + sets.length * 1024;
      const animation = frames.map((f) => ({ tileid: put(f.getContext('2d'), x * T, y * T) - base, duration }));
      defs.push({ id, animation });
      ids.push(id + base);
    }
  return (x, y) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = tile(x + i, y + j);
        if (loop[k]) throw Error('Overlapping motion at ' + [x + i, y + j]);
        loop[k] = ids[j * w + i];
      }
  };
}
export function data(name, d, visible = true) {
  layers.push({
    type: 'tilelayer',
    name,
    id: layers.length + 1,
    x: 0,
    y: 0,
    width: W,
    height: H,
    visible,
    opacity: 1,
    data: d,
  });
}
export function paint(name, c, visible = false) {
  const pixels = c.getImageData(0, 0, W * T, H * T).data;
  data(
    name,
    grid((x, y) => flat(pixels, x * T, y * T)),
    visible
  );
}
export function compile(c, trim, extras) {
  paint('Windward', c, true);
  data(
    'Hull',
    mask.map((v) => (v ? 0 : collision))
  );
  data(
    'start',
    grid((x, y) => (y === 65 && x >= 50 && x <= 53 ? spawn : 0))
  );
  data('Water and flight', loop);
  for (const [name, v] of extras) paint(name, v);
  layers.push({
    type: 'objectgroup',
    name: 'floorLayer',
    id: layers.length + 1,
    x: 0,
    y: 0,
    visible: true,
    opacity: 1,
    objects,
    draworder: 'topdown',
  });
  paint('Front edges', trim, true);
  flush();
  const out = {
    type: 'map',
    width: W,
    height: H,
    tilewidth: T,
    tileheight: T,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    version: '1.10',
    tiledversion: '1.11.2',
    infinite: false,
    compressionlevel: -1,
    nextlayerid: layers.length + 1,
    nextobjectid: objects.length + 1,
    properties: [
      prop('mapName', 'Windward'),
      prop('mapDescription', 'BAWES Universe • cowork, meet and present above the clouds'),
      prop('mapCopyright', rights),
      prop('script', 'windward.js'),
    ],
    layers,
    tilesets: sets,
  };
  writeFileSync('windward.tmj', JSON.stringify(out) + '\n');
  writeWam(zones);
  writeFileSync(
    'runtime.sha256',
    files
      .sort()
      .map((f) => createHash('sha256').update(readFileSync(f)).digest('hex') + '  ' + f + '\n')
      .join('')
  );
  console.log({
    layers: layers.length,
    walkable: mask.filter(Boolean).length,
    seats: objects.filter((o) => o.type === 'seat').length,
    images: sets.length,
    MiB: sets.reduce((s, t) => s + t.imageheight / 256, 0),
  });
}
