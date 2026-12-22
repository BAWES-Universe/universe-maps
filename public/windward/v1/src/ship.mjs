import { loadImage, Path2D } from '@napi-rs/canvas';
import { sheet, disc, line, box, brass, glow, glint, star, rect, ramp, tau, lamp, stripe } from './draw.mjs';
import { W, H, T, art, tile, mask, animate, paint, object, prop } from './atlas.mjs';
export const c = art(),
  trim = art(),
  extras = new Map(),
  mid = (x) => x * 32 + 16;
export function block(x, y, w = 1, h = 1, v = 0) {
  for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) mask[tile(a, b)] = v;
}
const [garden, cabin, sky] = await Promise.all(
  ['garden', 'cabin', 'sky'].map((f) => loadImage('src/' + f + '.png'))
);
function piece(raw, [x, y, w, h]) {
  const p = sheet(w, h);
  p.drawImage(raw, -x, -y);
  return p.canvas;
}
const parts = [
  [
    [0, 0, 414, 407],
    [418, 0, 416, 402],
    [837, 0, 417, 407],
    [0, 410, 417, 395],
    [425, 409, 405, 394],
    [837, 410, 417, 400],
    [2, 813, 410, 405],
    [416, 814, 416, 414],
    [835, 814, 413, 412],
  ],
  [
    [6, 1, 449, 398],
    [458, 0, 426, 399],
    [920, 0, 334, 401],
    [0, 421, 478, 328],
    [485, 426, 423, 324],
    [967, 413, 236, 336],
    [0, 862, 490, 302],
    [531, 749, 234, 481],
    [853, 762, 380, 456],
  ],
];
export const images = parts.flatMap((arr, i) => arr.map((a) => piece(i ? cabin : garden, a)));
export function sprite(id, x, y, w, h = w, dark = true, context = c) {
  const p = images[id];
  context.save();
  if (dark) {
    context.shadowColor = '#140e28b3';
    context.shadowOffsetX = 3;
    context.shadowOffsetY = 6;
    context.shadowBlur = 6;
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(p, x - w / 2, y - h / 2, w, h);
  context.restore();
}
export function pot(x, y, i = 3, s = 38) {
  block(x, y);
  sprite(i, mid(x), mid(y) - 4, s);
}
let seed = 42;
export function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function pattern(kind) {
  const ctx = sheet(128, 128);
  const wood = kind === 0;
  for (let j = 0; j < 128; j += wood ? 16 : 32)
    for (let i = -64; i < 128; i += wood ? 64 : 32) {
      const x = i + (wood && j % 32 ? 32 : 0),
        w = wood ? 64 : 32,
        h = wood ? 16 : 32;
      const tone = wood
        ? ['#bb774d', '#c28455', '#bf7950', '#c88a5f']
        : kind === 1
        ? ['#dfc4a1', '#e3ccad', '#e9ceac', '#e2c9a8']
        : ['#235364', '#245568', '#26576a', '#295865'];
      box(ctx, x, j, w, h, tone[Math.floor(4 * random())]);
      for (let k = 0; k < 130; k++) {
        box(
          ctx,
          x + random() * w,
          j + random() * h,
          wood ? random() * 16 : 1,
          1,
          random() > 0.45 ? '#71312818' : '#fffad21c'
        );
      }
      rect(ctx, x + 0.5, j + 0.5, w - 1, h - 1, wood ? 0 : 2, null, wood ? '#60282b69' : '#52475035');
      line(
        ctx,
        [
          [x, j + 1.5],
          [x + w, j + 1.5],
        ],
        '#ffecbd61'
      );
      if (wood) for (const dx of [4, w - 4]) disc(ctx, x + dx, j + 8, 1, '#51272b9c');
      else if (kind === 1) star(ctx, x, j, 4, '#ffe7be', '#95523e');
    }
  return c.createPattern(ctx.canvas, 'repeat');
}
export const [wood, limestone, petrol] = [0, 1, 2].map(pattern);
export function deck(x, y, w, h, r, fill, edged = true) {
  const shape = new Path2D();
  shape.roundRect(x * T, y * T, w * T, h * T, r * T);
  const gold = ramp(c.createLinearGradient(x * T, y * T, (x + w) * T, (y + h) * T), [
    '#80472b',
    '#ffe4a0',
    '#b87337',
    '#ffe39c',
    '#bf7c39',
    '#fff0b6',
    '#b4723e',
  ]);
  if (edged) {
    c.save();
    c.translate(3, 15);
    for (const [v, k] of [
      [46, '#15182f'],
      [38, '#17334f'],
      [25, '#10475d'],
      [14, '#171e38'],
    ]) {
      c.lineWidth = v;
      c.strokeStyle = k;
      c.stroke(shape);
    }
    c.restore();
    for (const [v, k] of [
      [41, '#181a29'],
      [38, gold],
      [33, '#28314b'],
      [30, '#86d5df'],
      [26, '#348698'],
      [21, '#203243'],
      [15, gold],
      [10, '#6d3429'],
      [7, '#ffe8ae'],
    ]) {
      c.lineWidth = v;
      c.strokeStyle = k;
      c.stroke(shape);
    }
  }
  c.fillStyle = fill;
  c.fill(shape);
  if (edged)
    for (const [v, k] of [
      [14, '#30103636'],
      [5, '#7d423378'],
      [2, '#ffdb8a'],
    ]) {
      c.lineWidth = v;
      c.strokeStyle = k;
      c.stroke(shape);
    }
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      if (c.isPointInPath(shape, mid(i), mid(j))) block(i, j, 1, 1, 1);
    }
}
function featherSky() {
  // Periodic overlap keeps the sky continuous without storing one texture per view.
  const raw = sheet(1254, 1254);
  raw.drawImage(sky, 0, 0);
  const buf = raw.getImageData(0, 0, 1254, 1254).data,
    s = sheet(1024, 1024),
    out = s.createImageData(1024, 1024);
  const mix = (i) => Math.min(1, i / 230);
  for (let j = 0; j < 1024; j++)
    for (let i = 0; i < 1024; i++) {
      const u = mix(i),
        v = mix(j);
      for (let k = 0; k < 3; k++) {
        const a = (dx, dy) => buf[4 * ((j + dy) * 1254 + i + dx) + k] || 0;
        const horizontal = (y) => u * a(0, y) + (1 - u) * a(1024, y);
        out.data[4 * (j * 1024 + i) + k] = v * horizontal(0) + (1 - v) * horizontal(1024);
      }
      out.data[4 * (j * 1024 + i) + 3] = 255;
    }
  s.putImageData(out, 0, 0);
  box(s, 0, 0, 1024, 1024, '#5971c622');
  box(s, 0, 0, 1024, 1024, ramp(s.createLinearGradient(0, 0, 0, 1024), ['#593b8f22', '#d9857a38', '#593b8f22']));
  for (let j = -180; j < H * T; j += 1024) for (let i = -128; i < W * T; i += 1024) c.drawImage(s.canvas, i, j);
  for (const [x, y, s] of [
    [13, 12, 76],
    [17, 9, 28],
    [82, 8, 117],
    [87, 10, 42],
    [24, 65, 90],
    [16, 59, 35],
    [75, 69, 42],
    [90, 58, 68],
    [28, 10, 26],
    [46, 76, 39],
  ]) {
    sprite(17, mid(x), mid(y), s, s * 1.2, false);
  }
}
function fins() {
  for (const d of [-1, 1]) {
    c.save();
    c.translate(1664, 0);
    c.scale(d, 1);
    for (const y of [0, 280]) {
      c.save();
      c.translate(0, y);
      const p = new Path2D('M 1000 1120 Q 1350 1190 1480 1480 L 1508 1608 Q 1370 1460 970 1420 Z');
      c.lineJoin = 'round';
      c.fillStyle = ramp(c.createLinearGradient(1080, 1500, 1270, 1140), [
        '#23355b',
        '#0a7995',
        '#b3e8df',
        '#267181',
        '#0a4359',
      ]);
      for (const [v, col] of [
        [14, '#2a2034'],
        [10, '#b05b23'],
        [7, '#ffdc85'],
      ]) {
        c.lineWidth = v;
        c.strokeStyle = col;
        c.stroke(p);
      }
      c.fill(p);
      c.clip(p);
      for (let i = 0; i < 8; i++)
        line(
          c,
          [
            [1030, 1330],
            [1500, 1370 + 49 * i],
          ],
          '#ffd070',
          4
        );
      c.restore();
    }
    const p = new Path2D('M 93 1900 Q 300 2040 720 2400 L 760 2470 Q 408 2320 55 2250 Z');
    c.fillStyle = ramp(c.createLinearGradient(130, 2180, 320, 1980), ['#153152', '#43c5ca', '#185477', '#38273d']);
    c.lineWidth = 12;
    c.strokeStyle = '#963f25';
    c.stroke(p);
    c.strokeStyle = '#ffe19e';
    c.lineWidth = 6;
    c.stroke(p);
    c.fill(p);
    c.clip(p);
    for (let i = 0; i < 6; i++)
      line(
        c,
        [
          [50, 1930 + i * 53],
          [704, 2422],
        ],
        '#ffd688',
        3
      );
    star(c, 318, 2240, 38);
    c.restore();
  }
}
export function hull() {
  featherSky();
  fins();
  // A swept wing with a tapered tail, gallery above and stepped terraces below.
  deck(38, 6, 28, 34, 12, petrol);
  deck(42, 44, 20, 29, 9, wood);
  deck(28, 25, 48, 35, 12, limestone);
  deck(13, 26, 78, 25, 9, wood);
  deck(19, 18, 18, 21, 5, wood);
  deck(65, 22, 26, 26, 6, wood);
  deck(26, 24, 52, 31, 7, wood, false);
  deck(36, 19, 32, 39, 10, limestone, false);
  deck(38, 13, 28, 17, 5, petrol, false);
  deck(41, 44, 22, 18, 6, limestone, false);
  // Fill internal joins without surrounding every function with walls.
  rect(c, 18 * T, 28 * T, 20 * T, 20 * T, 76, wood);
  rect(c, 66 * T, 26 * T, 24 * T, 23 * T, 64, wood);
  rect(c, 38 * T, 20 * T, 28 * T, 35 * T, 160, limestone);
  rect(c, 44 * T, 52 * T, 16 * T, 19 * T, 225, wood);
  for (const d of [1, -1]) {
    for (const y of [32, 46, 66]) {
      const x = 52 + d * (y === 66 ? 14 : 43),
        cx = x * T,
        cy = y * T;
      c.save();
      if (y === 66) {
        c.translate(cx, cy);
        c.scale(d, 1);
        stripe(c, -227, -22, 256, 44);
        c.restore();
      } else {
        c.translate(cx, cy);
        c.scale(d, 1);
        stripe(c, -146, -32, 146, 64);
        c.restore();
      }
      disc(c, cx, cy, 115, '#17223c', '#8b5629', 6);
      for (let a = 0; a < tau - 0.01; a += tau / 16) lamp(c, cx + 112 * Math.cos(a), cy + 112 * Math.sin(a), 0.58);
      sprite(6, cx, cy, 208);
    }
    sprite(8, 1664 + d * 460, 582, 138);
    block(d < 0 ? 36 : 65, 16, 3, 4);
  }
}
export function door(name, x, y, w) {
  const cx = (x + w / 2) * 32,
    cy = mid(y),
    width = 32 * w;
  block(x, y, w, 1, 1);
  rect(c, x * 32 - 1, y * 32 - 1, width + 2, 34, 2, petrol);
  for (const v of [-1, 1]) {
    line(
      c,
      [
        [cx - width / 2, cy + v * 12],
        [cx + width / 2, cy + v * 12],
      ],
      '#f9c279',
      2
    );
    const dx = cx + v * (width / 2 + 13);
    lamp(c, dx, cy, 1.12);
  }
  const leaf = art();
  extras.set(name, leaf);
  for (const v of [-1, 1]) {
    const x0 = cx + (v < 0 ? -width / 2 : 0);
    stripe(leaf, x0, cy - 11, width / 2, 22);
    rect(leaf, x0 + 4, cy - 7, width / 2 - 8, 14, 3, '#6bcbda8a');
    for (let i = 9; i < width / 2 - 5; i += 14)
      line(
        leaf,
        [
          [x0 + i, cy + 7],
          [x0 + i + 5, cy - 7],
        ],
        '#fff4c4a1',
        2
      );
    disc(leaf, cx + v * 7, cy, 3, '#fff9aa', '#713820');
  }
  object('door', name, cx, cy, [prop('span', width, 'int')]);
}
